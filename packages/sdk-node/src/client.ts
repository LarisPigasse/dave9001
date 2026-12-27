import {
  CLOUDEVENTS_SPEC_VERSION,
  EVENT_TYPE_PREFIX,
  SCHEMA_VERSION,
  createContract,
  resolveBounded,
  type ContractLimits,
  type EventInput,
  type EventName,
  type ParseIssue,
} from "@dave9001/contract";
import { DeliveryQueue } from "./queue.js";
import { createHttpTransport, type Transport } from "./transport.js";
import { uuidv7 } from "./uuid.js";

export const CLIENT_BOUNDS = {
  queueMaxSize: { default: 1024, min: 64, max: 16384 },
  requestTimeoutMs: { default: 8192, min: 1024, max: 65536 },
  retryInitialMs: { default: 1024, min: 256, max: 16384 },
  retryMaxMs: { default: 65536, min: 16384, max: 1048576 },
  closeTimeoutMs: { default: 8192, min: 1024, max: 65536 },
} as const;

export type ClientSettings = Record<keyof typeof CLIENT_BOUNDS, number>;

/**
 * `retrying` is the only problem that does not lose the event:
 * - `invalid`: it does not respect the contract and was not sent
 * - `queue_full`: too many events are already waiting
 * - `rejected`: the server refused it
 * - `undelivered`: still waiting when the client was closed
 * - `closed`: emitted after the client was closed
 */
export type ProblemCode =
  | "invalid"
  | "queue_full"
  | "retrying"
  | "rejected"
  | "undelivered"
  | "closed";

export interface Problem {
  code: ProblemCode;
  eventId: string;
  eventName: EventName;
  subject: string;
  message: string;
  issues?: ParseIssue[];
}

type Destination = { url: string; token: string } | { transport: Transport };

export type DaveClientOptions = Destination & {
  /** Technical emitter, for example `/orchestrators/invoicing`. */
  source: string;
  /** Who does the work, for example `agent:vera`. */
  actor: string;
  /** Called for every problem. By default problems become Node.js process warnings. */
  onProblem?: (problem: Problem) => void;
  settings?: Partial<ClientSettings>;
  /** Only needed when the DAVE installation does not use the default limits. */
  limits?: Partial<ContractLimits>;
};

export interface WorkOptions {
  /** Pass the parent's `correlationId` to link a child piece of work. */
  correlationId?: string;
}

export interface EmitOptions {
  /** Overrides the client's actor, for example when a person created the work. */
  actor?: string;
  /** When it happened, if not now. */
  time?: Date;
  /** Id of the event that caused this one. */
  causationId?: string;
}

/** Every method returns the event id, or undefined when the event was not queued. */
export interface Work {
  readonly subject: string;
  readonly correlationId: string;
  created(data: EventInput<"work.created">, options?: EmitOptions): string | undefined;
  started(data?: EventInput<"work.started">, options?: EmitOptions): string | undefined;
  completed(data: EventInput<"work.completed">, options?: EmitOptions): string | undefined;
  failed(data: EventInput<"work.failed">, options?: EmitOptions): string | undefined;
}

export interface DaveClient {
  /** Opens a piece of work, or resumes it when `correlationId` is given. */
  work(subject: string, options?: WorkOptions): Work;
  /** Sends what is waiting, then stops. Resolves to false if some events were lost. */
  close(): Promise<boolean>;
}

/** Throws only here, on wrong configuration. After that, no problem ever reaches the agent. */
export function createDaveClient(options: DaveClientOptions): DaveClient {
  const settings = resolveBounded(CLIENT_BOUNDS, options.settings);
  const { parseEvent } = createContract(options.limits);
  const transport =
    "transport" in options
      ? options.transport
      : createHttpTransport({ ...options, timeoutMs: settings.requestTimeoutMs });

  const report = (problem: Problem) => {
    try {
      (options.onProblem ?? warn)(problem);
    } catch {
      // A faulty handler must not stop the agent.
    }
  };

  const queue = new DeliveryQueue({
    transport,
    maxSize: settings.queueMaxSize,
    retryInitialMs: settings.retryInitialMs,
    retryMaxMs: settings.retryMaxMs,
    onRejected: (event, message) => report({ code: "rejected", ...describe(event), message }),
    onRetry: (event, message) => report({ code: "retrying", ...describe(event), message }),
  });

  let closing: Promise<boolean> | undefined;

  function emit<Name extends EventName>(
    name: Name,
    work: { subject: string; correlationId: string },
    data: EventInput<Name>,
    { actor = options.actor, time, causationId }: EmitOptions = {},
  ): string | undefined {
    const id = uuidv7();
    const context = { eventId: id, eventName: name, subject: work.subject };
    if (closing) {
      report({ code: "closed", ...context, message: "The client is closed" });
      return undefined;
    }

    const result = parseEvent({
      specversion: CLOUDEVENTS_SPEC_VERSION,
      id,
      source: options.source,
      type: `${EVENT_TYPE_PREFIX}${name}`,
      time: toTimestamp(time),
      subject: work.subject,
      dataschema: `urn:dave9001:schema:${name}:${SCHEMA_VERSION}`,
      actorid: actor,
      correlationid: work.correlationId,
      causationid: causationId,
      data,
    });
    if (!result.ok) {
      const message = result.issues.map((issue) => `${issue.path}: ${issue.message}`).join("; ");
      report({ code: "invalid", ...context, message, issues: result.issues });
      return undefined;
    }
    if (!queue.push(result.event)) {
      report({ code: "queue_full", ...context, message: `${settings.queueMaxSize} events waiting` });
      return undefined;
    }
    return id;
  }

  async function drain(): Promise<boolean> {
    const empty = await queue.waitUntilEmpty(settings.closeTimeoutMs);
    for (const event of queue.stop()) {
      report({ code: "undelivered", ...describe(event), message: "The client was closed" });
    }
    return empty;
  }

  return {
    work(subject, { correlationId = uuidv7() } = {}) {
      const work = { subject, correlationId };
      return {
        ...work,
        created: (data, emitOptions) => emit("work.created", work, data, emitOptions),
        started: (data = {}, emitOptions) => emit("work.started", work, data, emitOptions),
        completed: (data, emitOptions) => emit("work.completed", work, data, emitOptions),
        failed: (data, emitOptions) => emit("work.failed", work, data, emitOptions),
      };
    },
    close() {
      closing ??= drain();
      return closing;
    },
  };
}

function describe(event: { id: string; type: string; subject: string }) {
  const eventName = event.type.slice(EVENT_TYPE_PREFIX.length) as EventName;
  return { eventId: event.id, eventName, subject: event.subject };
}

/** An invalid date becomes an invalid event, not an exception. */
function toTimestamp(time: Date = new Date()): string {
  return Number.isNaN(time.getTime()) ? "invalid date" : time.toISOString();
}

function warn({ code, eventName, subject, message }: Problem): void {
  process.emitWarning(`${eventName} (${subject}) ${code}: ${message}`, "DaveWarning");
}
