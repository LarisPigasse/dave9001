import type { DaveEvent } from "@dave9001/contract";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createDaveClient,
  type DaveClientOptions,
  type Problem,
  type SendResult,
} from "../src/index.js";

const accepted: SendResult = { status: "accepted" };
const unavailable: SendResult = { status: "retry", reason: "HTTP 503" };

/** Client with an in-memory transport that answers with `next`. */
function setup(options: Partial<Pick<DaveClientOptions, "settings" | "onProblem">> = {}) {
  const sent: DaveEvent[] = [];
  const problems: Problem[] = [];
  const next = vi.fn<(event: DaveEvent) => Promise<SendResult>>(async () => accepted);
  const client = createDaveClient({
    source: "/orchestrators/invoicing",
    actor: "agent:vera",
    onProblem: (problem) => problems.push(problem),
    ...options,
    transport: {
      async send(event) {
        const result = await next(event);
        if (result.status === "accepted") sent.push(event);
        return result;
      },
    },
  });
  return { client, sent, problems, next, codes: () => problems.map(({ code }) => code) };
}

beforeEach(() => void vi.useFakeTimers({ now: new Date("2026-12-16T10:32:11Z") }));
afterEach(() => void vi.useRealTimers());

describe("events", () => {
  it("fills in the envelope", async () => {
    const { client, sent } = setup();
    const work = client.work("batch-07");
    const id = work.created({ title: "Invoices" });
    await client.close();
    expect(sent).toEqual([
      {
        specversion: "1.0",
        id,
        source: "/orchestrators/invoicing",
        type: "dave9001.work.created",
        time: "2026-12-16T10:32:11.000Z",
        subject: "batch-07",
        dataschema: "urn:dave9001:schema:work.created:1.0",
        actorid: "agent:vera",
        correlationid: work.correlationId,
        data: { title: "Invoices", priority: "normal" },
      },
    ]);
  });

  it("sends every type in order, on the same correlation", async () => {
    const { client, sent, problems } = setup();
    const work = client.work("batch-07");
    work.created({ title: "Invoices" });
    work.started();
    work.completed({ outcome: "success" });
    work.failed({ category: "timeout", retryable: true });
    expect(await client.close()).toBe(true);
    expect(sent.map((event) => event.type)).toEqual([
      "dave9001.work.created",
      "dave9001.work.started",
      "dave9001.work.completed",
      "dave9001.work.failed",
    ]);
    expect(new Set(sent.map((event) => event.correlationid)).size).toBe(1);
    expect(problems).toEqual([]);
  });

  it("accepts actor, time, cause and parent correlation", async () => {
    const { client, sent } = setup();
    const parent = client.work("parent");
    const cause = parent.started();
    const child = client.work("child", { correlationId: parent.correlationId });
    child.created(
      { title: "Child" },
      { actor: "human:laura", time: new Date("2026-12-16T09:00:00Z"), causationId: cause ?? "" },
    );
    await client.close();
    expect(sent[1]).toMatchObject({
      actorid: "human:laura",
      time: "2026-12-16T09:00:00.000Z",
      causationid: cause,
      correlationid: parent.correlationId,
    });
  });
});

describe("problems never reach the agent", () => {
  it("reports an invalid event and does not send it", async () => {
    const { client, sent, problems } = setup();
    expect(client.work("batch-07").created({ title: "" })).toBeUndefined();
    expect(client.work("not valid").started()).toBeUndefined();
    expect(client.work("batch-07").started({}, { time: new Date("nope") })).toBeUndefined();
    await client.close();
    expect(sent).toEqual([]);
    expect(problems.map(({ code, issues }) => [code, issues?.[0]?.path])).toEqual([
      ["invalid", "data.title"],
      ["invalid", "subject"],
      ["invalid", "time"],
    ]);
  });

  it("goes on after a rejected event", async () => {
    const { client, sent, codes, next } = setup();
    next.mockResolvedValueOnce({ status: "rejected", reason: "HTTP 422" });
    client.work("first").started();
    client.work("second").started();
    await client.close();
    expect(codes()).toEqual(["rejected"]);
    expect(sent.map((event) => event.subject)).toEqual(["second"]);
  });

  it("survives a handler that throws", async () => {
    const { client, sent } = setup({
      onProblem: () => {
        throw new Error("faulty handler");
      },
    });
    client.work("batch-07").created({ title: "" });
    client.work("batch-07").started();
    await client.close();
    expect(sent).toHaveLength(1);
  });

  it("uses process warnings by default", () => {
    const emitWarning = vi.spyOn(process, "emitWarning").mockImplementation(() => {});
    const { client } = setup({ onProblem: undefined });
    client.work("batch-07").created({ title: "" });
    expect(emitWarning).toHaveBeenCalledOnce();
    emitWarning.mockRestore();
  });
});

describe("unreachable server", () => {
  it("retries with growing delays and keeps the order", async () => {
    const { client, sent, codes, next } = setup();
    next.mockResolvedValueOnce(unavailable).mockRejectedValueOnce(new Error("connection reset"));
    client.work("first").started();
    client.work("second").started();
    await vi.advanceTimersByTimeAsync(1023);
    expect(next).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(next).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(2047);
    expect(sent).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(sent.map((event) => event.subject)).toEqual(["first", "second"]);
    expect(codes()).toEqual(["retrying", "retrying"]);
  });

  it("never waits longer than the maximum delay", async () => {
    const { client, next } = setup({ settings: { retryInitialMs: 16384, retryMaxMs: 16384 } });
    next.mockResolvedValue(unavailable);
    client.work("batch-07").started();
    await vi.advanceTimersByTimeAsync(16384 * 3);
    expect(next).toHaveBeenCalledTimes(4);
  });

  it("reports the events that do not fit in the queue", async () => {
    const { client, codes, next } = setup({ settings: { queueMaxSize: 64 } });
    next.mockResolvedValue(unavailable);
    const ids = Array.from({ length: 65 }, () => client.work("batch-07").started());
    expect(ids.filter((id) => id === undefined)).toHaveLength(1);
    expect(codes()).toEqual(["queue_full"]);
  });

  it("closes in time and reports what was lost", async () => {
    const { client, codes, next } = setup();
    next.mockResolvedValue(unavailable);
    client.work("batch-07").started();
    const closed = client.close();
    await vi.advanceTimersByTimeAsync(8192);
    expect(await closed).toBe(false);
    expect(codes().filter((code) => code !== "retrying")).toEqual(["undelivered"]);
    const calls = next.mock.calls.length;
    await vi.advanceTimersByTimeAsync(65536);
    expect(next).toHaveBeenCalledTimes(calls);
  });

  it("refuses events after closing", async () => {
    const { client, codes } = setup();
    await client.close();
    expect(client.work("batch-07").started()).toBeUndefined();
    expect(codes()).toEqual(["closed"]);
  });
});

describe("configuration", () => {
  it("rejects wrong values at startup", () => {
    expect(() => setup({ settings: { queueMaxSize: 1 } })).toThrow(RangeError);
    const common = { source: "/x", actor: "agent:vera", token: "test-token" };
    expect(() => createDaveClient({ ...common, url: "not a url" })).toThrow(TypeError);
    expect(() => createDaveClient({ ...common, url: "ftp://localhost" })).toThrow(TypeError);
    expect(() => createDaveClient({ ...common, url: "http://user:pass@localhost" })).toThrow(TypeError);
  });

  it("does not repeat an invalid token in the error", () => {
    const options = { source: "/x", actor: "agent:vera", url: "http://localhost" };
    expect(() => createDaveClient({ ...options, token: "private\nvalue" })).toThrow(
      "token must contain only visible ASCII characters",
    );
  });
});
