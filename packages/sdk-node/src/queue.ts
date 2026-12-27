import type { DaveEvent } from "@dave9001/contract";
import type { SendResult, Transport } from "./transport.js";

export interface DeliveryQueueOptions {
  transport: Transport;
  maxSize: number;
  retryInitialMs: number;
  retryMaxMs: number;
  onRejected: (event: DaveEvent, reason: string) => void;
  onRetry: (event: DaveEvent, reason: string) => void;
}

/** Delivers events one at a time, in order. Temporary failures are retried with growing delays. */
export class DeliveryQueue {
  readonly #options: DeliveryQueueOptions;
  readonly #events: DaveEvent[] = [];
  readonly #idleWaiters = new Set<() => void>();
  #running = false;
  #stopped = false;

  constructor(options: DeliveryQueueOptions) {
    this.#options = options;
  }

  /** Returns false when the queue is full. */
  push(event: DaveEvent): boolean {
    if (this.#events.length >= this.#options.maxSize) return false;
    this.#events.push(event);
    if (!this.#running) void this.#run();
    return true;
  }

  /** Resolves to true once the queue is empty, or to false when time runs out. */
  async waitUntilEmpty(timeoutMs: number): Promise<boolean> {
    if (this.#events.length === 0) return true;
    return new Promise((resolve) => {
      const finish = (empty: boolean) => {
        clearTimeout(timer);
        this.#idleWaiters.delete(onIdle);
        resolve(empty);
      };
      const onIdle = () => finish(true);
      const timer = setTimeout(() => finish(false), timeoutMs);
      this.#idleWaiters.add(onIdle);
    });
  }

  /** Stops delivering and returns the events that were not delivered. */
  stop(): DaveEvent[] {
    this.#stopped = true;
    return this.#events.splice(0);
  }

  async #run(): Promise<void> {
    this.#running = true;
    let delay = this.#options.retryInitialMs;

    while (!this.#stopped) {
      const event = this.#events[0];
      if (event === undefined) break;

      const result = await this.#send(event);
      if (this.#stopped) break;

      if (result.status === "retry") {
        this.#options.onRetry(event, result.reason);
        await sleep(delay);
        delay = Math.min(delay * 2, this.#options.retryMaxMs);
        continue;
      }

      this.#events.shift();
      delay = this.#options.retryInitialMs;
      if (result.status === "rejected") this.#options.onRejected(event, result.reason);
    }

    this.#running = false;
    for (const notify of [...this.#idleWaiters]) notify();
  }

  async #send(event: DaveEvent): Promise<SendResult> {
    try {
      return await this.#options.transport.send(event);
    } catch (error) {
      return { status: "retry", reason: error instanceof Error ? error.message : String(error) };
    }
  }
}

/** Does not keep the process alive: an unreachable server must not stop an agent from exiting. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms).unref();
  });
}
