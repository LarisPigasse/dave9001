import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import {
  SCHEMA_VERSION,
  createContract,
  createJsonSchemas,
  type EventName,
} from "../src/index.js";
import { eventNames, fullData, makeEvent, minimalData } from "./fixtures.js";

const schemas = createJsonSchemas();
const { parseEvent } = createContract();
const ajv = new Ajv2020({ strict: true, allErrors: true });
addFormats.default(ajv);
const validators = Object.fromEntries(
  eventNames.map((name) => [name, ajv.compile(schemas[name])]),
);

/** The JSON Schema and Zod must give the same answer. */
function expectBoth(name: EventName, input: unknown, valid: boolean) {
  const json = JSON.parse(JSON.stringify(input));
  expect({ zod: parseEvent(json).ok, jsonSchema: validators[name]?.(json) }).toEqual({
    zod: valid,
    jsonSchema: valid,
  });
}

describe("published files", () => {
  it.each(eventNames)("%s is up to date (otherwise run: pnpm schemas)", async (name) => {
    await expect(`${JSON.stringify(schemas[name], null, 2)}\n`).toMatchFileSnapshot(
      `../schemas/${SCHEMA_VERSION}/${name}.json`,
    );
  });
});

describe("same answer as Zod", () => {
  it.each(eventNames)("accepts valid %s events", (name) => {
    expectBoth(name, makeEvent(name, minimalData[name]), true);
    expectBoth(name, makeEvent(name, fullData[name]), true);
  });

  it.each(eventNames)("accepts unknown extensions but not undeclared data in %s", (name) => {
    expectBoth(name, makeEvent(name, minimalData[name], { customerref: "x" }), true);
    expectBoth(name, makeEvent(name, { ...minimalData[name], extra: 1 }), false);
  });

  it.each([
    "specversion", "id", "source", "type", "time", "subject",
    "dataschema", "actorid", "correlationid", "data",
  ])("requires %s", (field) => {
    expectBoth("work.started", makeEvent("work.started", {}, { [field]: undefined }), false);
  });

  it.each([
    ["id", "9b2f6c1e-3d4a-4f5b-8c6d-7e8f9a0b1c2d"],
    ["source", "with spaces"],
    ["time", "16/12/2026 10:32"],
    ["subject", "x".repeat(129)],
    ["actorid", "robot:vera"],
    ["correlationid", "not-a-uuid"],
    ["traceparent", "not-a-trace"],
    ["dataschema", "urn:dave9001:schema:work.started:1.1"],
  ])("rejects an invalid %s", (field, value) => {
    expectBoth("work.started", makeEvent("work.started", {}, { [field]: value }), false);
  });

  const metricsOf = (length: number) =>
    Object.fromEntries(Array.from({ length }, (_, index) => [`metric_${index}`, index]));
  const listOf = (length: number) => Array.from({ length }, (_, index) => `item-${index}`);

  it.each<[string, EventName, unknown, boolean]>([
    ["blank text", "work.created", { title: "   " }, false],
    ["text at the limit", "work.created", { title: "x".repeat(256) }, true],
    ["text beyond the limit", "work.created", { title: "x".repeat(257) }, false],
    ["list at the limit", "work.created", { title: "x", depends_on: listOf(16) }, true],
    ["list beyond the limit", "work.created", { title: "x", depends_on: listOf(17) }, false],
    ["metrics at the limit", "work.completed", { outcome: "success", metrics: metricsOf(16) }, true],
    ["metrics beyond the limit", "work.completed", { outcome: "success", metrics: metricsOf(17) }, false],
    ["a bad metric key", "work.completed", { outcome: "success", metrics: { "Bad Key": 1 } }, false],
    ["owner as next", "work.completed", { outcome: "success", next: { to: "owner", role: "approver" } }, true],
    ["next without role", "work.completed", { outcome: "success", next: { to: "owner" } }, false],
    ["negative items", "work.started", { expected_items: -1 }, false],
    ["missing retryable", "work.failed", { category: "timeout" }, false],
  ])("agrees on %s", (_, name, data, valid) => {
    expectBoth(name, makeEvent(name, data), valid);
  });
});
