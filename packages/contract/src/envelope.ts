import { z } from "zod";

/** CloudEvents version used by the event envelope. */
export const CLOUDEVENTS_SPEC_VERSION = "1.0";

/** Prefix shared by every DAVE 9001 event type. */
export const EVENT_TYPE_PREFIX = "dave9001.";

export const entityIdSchema = z.string().regex(/^(agent|human|system):[a-z0-9][a-z0-9-]{0,62}$/);
export const subjectSchema = z.string().regex(/^[A-Za-z0-9._:-]{1,128}$/);
export const timestampSchema = z.iso.datetime({ offset: true });

/** Unknown attributes are stripped here; `parseEvent` reports their names. */
export const envelopeSchema = z.object({
  specversion: z.literal(CLOUDEVENTS_SPEC_VERSION),
  id: z.uuidv7(),
  source: z.string().regex(/^[^\s]{1,256}$/),
  type: z.string().regex(/^dave9001\.[a-z_]+\.[a-z_]+$/),
  time: timestampSchema,
  subject: subjectSchema,
  dataschema: z.string().regex(/^urn:dave9001:schema:[a-z_]+\.[a-z_]+:\d+\.\d+$/),
  datacontenttype: z.literal("application/json").optional(),
  actorid: entityIdSchema,
  correlationid: z.uuid(),
  causationid: z.uuid().optional(),
  traceparent: z
    .string()
    .regex(/^[0-9a-f]{2}-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}$/)
    .optional(),
  data: z.record(z.string(), z.unknown()),
});

export type Envelope = z.infer<typeof envelopeSchema>;
