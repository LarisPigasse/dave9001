import { z } from "zod";
import { entityIdSchema, subjectSchema, timestampSchema } from "./envelope.js";
import type { ContractLimits } from "./limits.js";

const workRoleSchema = z.enum(["executor", "reviewer", "approver"]);

/**
 * Builds the `data` schemas of the phase 1 events. Undeclared fields are rejected.
 * `meta` carries into JSON Schema the rules that Zod cannot convert by itself.
 */
export function createWorkDataSchemas(limits: ContractLimits) {
  const text = z
    .string()
    .trim()
    .min(1)
    .max(limits.event_text_max_length)
    .meta({ pattern: "\\S" });

  const metrics = z
    .record(z.string().regex(/^[a-z][a-z0-9_]{0,62}$/), z.number())
    .refine((value) => Object.keys(value).length <= limits.event_metrics_max_keys, {
      message: `Too many metrics: at most ${limits.event_metrics_max_keys} keys`,
    })
    .meta({ maxProperties: limits.event_metrics_max_keys });

  return {
    "work.created": z.strictObject({
      title: text,
      description: text.optional(),
      requested_by: entityIdSchema.optional(),
      priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
      due_at: timestampSchema.optional(),
      depends_on: z.array(subjectSchema).max(limits.event_list_max_items).optional(),
      department: text.optional(),
    }),
    "work.started": z.strictObject({
      expected_items: z.int().nonnegative().optional(),
    }),
    "work.completed": z.strictObject({
      outcome: z.enum(["success", "partial"]),
      summary: text.optional(),
      metrics: metrics.optional(),
      artifacts: z
        .array(z.strictObject({ label: text, ref: text }))
        .max(limits.event_list_max_items)
        .optional(),
      next: z
        .strictObject({
          to: z.union([entityIdSchema, z.literal("owner")]),
          role: workRoleSchema,
        })
        .optional(),
    }),
    "work.failed": z.strictObject({
      category: z.enum([
        "missing_data",
        "external_service",
        "permission_denied",
        "timeout",
        "internal_error",
        "other",
      ]),
      retryable: z.boolean(),
      summary: text.optional(),
      metrics: metrics.optional(),
    }),
  };
}

export type WorkDataSchemas = ReturnType<typeof createWorkDataSchemas>;
