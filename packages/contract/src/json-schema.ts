import { z } from "zod";
import { SCHEMA_VERSION, createContract, type EventName } from "./contract.js";
import { EVENT_TYPE_PREFIX, envelopeSchema } from "./envelope.js";
import type { ContractLimits } from "./limits.js";

/** Generates one JSON Schema per event type, covering both envelope and `data`. */
export function createJsonSchemas(overrides: Partial<ContractLimits> = {}) {
  const { dataSchemas } = createContract(overrides);

  const toJsonSchema = (name: EventName) => {
    const urn = `urn:dave9001:schema:${name}:${SCHEMA_VERSION}`;
    const event = envelopeSchema.extend({
      type: z.literal(`${EVENT_TYPE_PREFIX}${name}`),
      dataschema: z.literal(urn),
      data: dataSchemas[name],
    });
    // "input": describes what an agent sends, before defaults are applied.
    const { $schema, ...schema } = z.toJSONSchema(event, { io: "input" });
    return { $schema, $id: urn, title: `${EVENT_TYPE_PREFIX}${name}`, ...schema };
  };

  return {
    "work.created": toJsonSchema("work.created"),
    "work.started": toJsonSchema("work.started"),
    "work.completed": toJsonSchema("work.completed"),
    "work.failed": toJsonSchema("work.failed"),
  } satisfies Record<EventName, unknown>;
}
