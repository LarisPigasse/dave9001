import { z } from "zod";
import { EVENT_TYPE_PREFIX, envelopeSchema, type Envelope } from "./envelope.js";
import { resolveLimits, type ContractLimits } from "./limits.js";
import { createWorkDataSchemas, type WorkDataSchemas } from "./work-events.js";

/** Schema version currently supported for every event type. */
export const SCHEMA_VERSION = "1.0";

export type EventName = keyof WorkDataSchemas;

/** What an agent provides as `data`, before defaults are applied. */
export type EventInput<Name extends EventName> = z.input<WorkDataSchemas[Name]>;

/** A valid event: checking `type` narrows `data`. */
export type DaveEvent = {
  [Name in EventName]: Omit<Envelope, "type" | "data"> & {
    type: `${typeof EVENT_TYPE_PREFIX}${Name}`;
    data: z.infer<WorkDataSchemas[Name]>;
  };
}[EventName];

export type ParseErrorCode =
  | "invalid_envelope"
  | "unknown_type"
  | "unsupported_version"
  | "invalid_data";

/** Never carries the rejected values, only where and why. */
export interface ParseIssue {
  path: string;
  message: string;
}

export type ParseResult =
  | { ok: true; event: DaveEvent; discardedExtensions: string[] }
  | { ok: false; code: ParseErrorCode; issues: ParseIssue[] };

const KNOWN_ATTRIBUTES = new Set(Object.keys(envelopeSchema.shape));

function toIssues(error: z.ZodError, prefix: string[] = []): ParseIssue[] {
  return error.issues.map((issue) => ({
    path: [...prefix, ...issue.path].map(String).join("."),
    message: issue.message,
  }));
}

function fail(code: ParseErrorCode, issues: ParseIssue[]): ParseResult {
  return { ok: false, code, issues };
}

/** Creates the validator used by both emitters and server, with the given limits. */
export function createContract(overrides: Partial<ContractLimits> = {}) {
  const limits = resolveLimits(overrides);
  const dataSchemas = createWorkDataSchemas(limits);

  function parseEvent(input: unknown): ParseResult {
    const envelope = envelopeSchema.safeParse(input);
    if (!envelope.success) return fail("invalid_envelope", toIssues(envelope.error));

    const { type, dataschema, data } = envelope.data;
    const name = type.slice(EVENT_TYPE_PREFIX.length);
    if (!Object.hasOwn(dataSchemas, name)) {
      return fail("unknown_type", [{ path: "type", message: `Unknown event type: ${type}` }]);
    }

    const [schemaName, version] = dataschema.split(":").slice(-2);
    if (schemaName !== name) {
      return fail("invalid_envelope", [
        { path: "dataschema", message: "Schema does not match the event type" },
      ]);
    }
    if (version !== SCHEMA_VERSION) {
      return fail("unsupported_version", [
        { path: "dataschema", message: `Unsupported version ${version}, expected ${SCHEMA_VERSION}` },
      ]);
    }

    const parsedData = dataSchemas[name as EventName].safeParse(data);
    if (!parsedData.success) return fail("invalid_data", toIssues(parsedData.error, ["data"]));

    return {
      ok: true,
      event: { ...envelope.data, data: parsedData.data } as DaveEvent,
      discardedExtensions: Object.keys(input as object).filter((key) => !KNOWN_ATTRIBUTES.has(key)),
    };
  }

  return { limits, dataSchemas, parseEvent };
}

export type Contract = ReturnType<typeof createContract>;
