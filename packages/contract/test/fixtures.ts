import type { EventName } from "../src/index.js";

export function makeEvent(name: string, data: unknown, overrides: Record<string, unknown> = {}) {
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

export const minimalData: Record<EventName, Record<string, unknown>> = {
  "work.created": { title: "Fatture di novembre" },
  "work.started": {},
  "work.completed": { outcome: "success" },
  "work.failed": { category: "timeout", retryable: true },
};

export const fullData: Record<EventName, Record<string, unknown>> = {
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

export const eventNames = Object.keys(minimalData) as EventName[];
