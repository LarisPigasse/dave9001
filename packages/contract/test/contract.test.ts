import { describe, expect, it } from "vitest";
import { createContract, type EventName, type ParseErrorCode } from "../src/index.js";

const { parseEvent } = createContract();

function makeEvent(name: string, data: unknown, overrides: Record<string, unknown> = {}) {
  return {
    specversion: "1.0",
    id: "0193d2a1-7c4e-7b2a-9d41-3e8f5a6b7c8d",
    source: "/orchestrators/fatturazione",
    type: `dave9001.${name}`,
    time: "2026-12-16T10:32:11Z",
    subject: "fatture-novembre-batch-07",
    dataschema: `urn:dave9001:schema:${name}:1.0`,
    actorid: "agent:vera",
    correlationid: "0193d2a0-1111-7aaa-8bbb-ccccdddd0001",
    data,
    ...overrides,
  };
}

function expectError(input: unknown, code: ParseErrorCode, path?: string) {
  const result = parseEvent(input);
  expect(result).toMatchObject({ ok: false, code });
  if (!result.ok && path !== undefined) {
    expect(result.issues.map((issue) => issue.path)).toContain(path);
  }
}

const minimalData: Record<EventName, Record<string, unknown>> = {
  "work.created": { title: "Fatture di novembre" },
  "work.started": {},
  "work.completed": { outcome: "success" },
  "work.failed": { category: "timeout", retryable: true },
};

const fullData: Record<EventName, Record<string, unknown>> = {
  "work.created": {
    title: "Fatture di novembre",
    description: "Emissione del lotto 07",
    requested_by: "human:laura",
    priority: "high",
    due_at: "2026-12-20T18:00:00+01:00",
    depends_on: ["fatture-novembre-batch-06"],
    department: "Amministrazione",
  },
  "work.started": { expected_items: 12 },
  "work.completed": {
    outcome: "success",
    summary: "Fatture di novembre emesse",
    metrics: { documents_processed: 12 },
    artifacts: [{ label: "Lotto 07", ref: "fatture/novembre/lotto-07.pdf" }],
    next: { to: "agent:luca", role: "reviewer" },
  },
  "work.failed": {
    category: "external_service",
    retryable: false,
    summary: "Servizio di fatturazione non raggiungibile",
    metrics: { documents_processed: 3 },
  },
};

const names = Object.keys(minimalData) as EventName[];

describe("valid events", () => {
  it.each(names)("accepts %s with only the required fields", (name) => {
    expect(parseEvent(makeEvent(name, minimalData[name]))).toMatchObject({ ok: true });
  });

  it.each(names)("accepts %s with every field and keeps its data", (name) => {
    const input = makeEvent(name, fullData[name]);
    expect(parseEvent(input)).toEqual({ ok: true, event: input, discardedExtensions: [] });
  });

  it("applies the default priority", () => {
    const result = parseEvent(makeEvent("work.created", { title: "Test" }));
    expect(result).toMatchObject({ event: { data: { priority: "normal" } } });
  });

  it("lets an agent hand its work to its owner", () => {
    const data = { outcome: "success", next: { to: "owner", role: "approver" } };
    expect(parseEvent(makeEvent("work.completed", data))).toMatchObject({ ok: true });
  });
});

describe("envelope", () => {
  it.each([
    "specversion", "id", "source", "type", "time", "subject",
    "dataschema", "actorid", "correlationid", "data",
  ])("requires %s", (field) => {
    const input = makeEvent("work.started", {}, { [field]: undefined });
    expectError(input, "invalid_envelope", field);
  });

  it.each([
    ["specversion", "0.3"],
    ["id", "9b2f6c1e-3d4a-4f5b-8c6d-7e8f9a0b1c2d"],
    ["time", "16/12/2026 10:32"],
    ["subject", "fatture novembre"],
    ["subject", "x".repeat(129)],
    ["actorid", "vera"],
    ["actorid", "robot:vera"],
    ["traceparent", "not-a-trace"],
    ["datacontenttype", "text/xml"],
    ["data", "text"],
  ])("rejects an invalid %s: %s", (field, value) => {
    expectError(makeEvent("work.started", {}, { [field]: value }), "invalid_envelope", field);
  });

  it.each([null, undefined, "text", 42, []])("rejects a non-event input: %s", (input) => {
    expectError(input, "invalid_envelope");
  });

  it("discards unknown extensions and reports only their names", () => {
    const result = parseEvent(makeEvent("work.started", {}, { customerref: "private value" }));
    expect(result).toMatchObject({ ok: true, discardedExtensions: ["customerref"] });
    expect(JSON.stringify(result)).not.toContain("private value");
  });
});

describe("type and version", () => {
  it.each(["work.unknown", "approval.requested"])("reports %s as unknown", (name) => {
    expectError(makeEvent(name, {}), "unknown_type", "type");
  });

  it.each(["1.1", "2.0"])("reports version %s as unsupported", (version) => {
    const dataschema = `urn:dave9001:schema:work.started:${version}`;
    expectError(makeEvent("work.started", {}, { dataschema }), "unsupported_version", "dataschema");
  });

  it("rejects a schema that belongs to another type", () => {
    const dataschema = "urn:dave9001:schema:work.failed:1.0";
    expectError(makeEvent("work.started", {}, { dataschema }), "invalid_envelope", "dataschema");
  });
});

describe("data", () => {
  it.each(names)("rejects undeclared fields in %s without leaking their value", (name) => {
    const input = makeEvent(name, { ...minimalData[name], customer_email: "private value" });
    expectError(input, "invalid_data", "data");
    expect(JSON.stringify(parseEvent(input))).not.toContain("private value");
  });

  it.each([
    ["work.created", {}, "data.title"],
    ["work.created", { title: "   " }, "data.title"],
    ["work.started", { expected_items: -1 }, "data.expected_items"],
    ["work.completed", {}, "data.outcome"],
    ["work.completed", { outcome: "success", metrics: { "Bad Key": 1 } }, "data.metrics.Bad Key"],
    ["work.completed", { outcome: "success", metrics: { pages: "12" } }, "data.metrics.pages"],
    ["work.failed", { category: "timeout" }, "data.retryable"],
    ["work.failed", { category: "boom", retryable: true }, "data.category"],
  ])("rejects invalid %s data: %j", (name, data, path) => {
    expectError(makeEvent(name, data), "invalid_data", path);
  });
});

describe("limits", () => {
  const listOf = (length: number) => Array.from({ length }, (_, index) => `item-${index}`);
  const metricsOf = (length: number) =>
    Object.fromEntries(listOf(length).map((_, index) => [`metric_${index}`, index]));

  it.each([
    ["text", "work.created", (size: number) => ({ title: "x".repeat(size) }), 256],
    ["list", "work.created", (size: number) => ({ title: "Test", depends_on: listOf(size) }), 16],
    ["metrics", "work.completed", (size: number) => ({ outcome: "success", metrics: metricsOf(size) }), 16],
  ])("accepts %s up to the limit and rejects it beyond", (_, name, dataOf, limit) => {
    expect(parseEvent(makeEvent(name, dataOf(limit)))).toMatchObject({ ok: true });
    expectError(makeEvent(name, dataOf(limit + 1)), "invalid_data");
  });

  it("applies configured limits", () => {
    const strict = createContract({ event_text_max_length: 64 });
    const input = makeEvent("work.created", { title: "x".repeat(65) });
    expect(strict.parseEvent(input)).toMatchObject({ ok: false, code: "invalid_data" });
  });
});
