import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { DaveEvent } from "@dave9001/contract";
import { afterEach, describe, expect, it } from "vitest";
import { createHttpTransport } from "../src/index.js";

const event = { id: "test" } as DaveEvent;
let stop: (() => void) | undefined;
afterEach(() => stop?.());

async function listen(handler: (request: IncomingMessage, response: ServerResponse) => void) {
  const server = createServer(handler);
  stop = () => {
    server.closeAllConnections();
    server.close();
  };
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const send = (url: string, timeoutMs = 2048) =>
  createHttpTransport({ url, token: "test-token", timeoutMs }).send(event);

describe("HTTP transport", () => {
  it.each(["", "/", "/dave", "/dave/"])("posts the event under base path '%s'", async (base) => {
    const received: Record<string, unknown> = {};
    const url = await listen(async (request, response) => {
      let body = "";
      for await (const chunk of request) body += chunk;
      const { authorization, "content-type": type } = request.headers;
      Object.assign(received, { method: request.method, url: request.url, authorization, type, body });
      response.writeHead(202).end();
    });
    expect(await send(url + base)).toEqual({ status: "accepted" });
    expect(received).toEqual({
      method: "POST",
      url: `${base.replace(/\/$/, "")}/api/v1/events`,
      authorization: "Bearer test-token",
      type: "application/cloudevents+json",
      body: JSON.stringify(event),
    });
  });

  it.each([
    [301, "rejected"],
    [401, "rejected"],
    [422, "rejected"],
    [408, "retry"],
    [429, "retry"],
    [503, "retry"],
  ])("maps HTTP %i to %s", async (code, status) => {
    const url = await listen((_, response) => response.writeHead(code, { location: "/" }).end());
    expect(await send(url)).toEqual({ status, reason: `HTTP ${code}` });
  });

  it("asks to retry when the server does not answer in time", async () => {
    const url = await listen(() => {});
    expect(await send(url, 64)).toMatchObject({ status: "retry" });
  });

  it("asks to retry when the server is down", async () => {
    const url = await listen(() => {});
    stop?.();
    expect(await send(url)).toEqual({ status: "retry", reason: "fetch failed (ECONNREFUSED)" });
  });
});
