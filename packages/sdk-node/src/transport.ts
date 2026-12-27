import type { DaveEvent } from "@dave9001/contract";

/** `retry`: temporary problem, try again later. `rejected`: sending again would not help. */
export type SendResult =
  | { status: "accepted" }
  | { status: "retry"; reason: string }
  | { status: "rejected"; reason: string };

/** Delivers one event. Replaceable: HTTP by default, in memory for tests and simulator. */
export interface Transport {
  send(event: DaveEvent): Promise<SendResult>;
}

export interface HttpTransportOptions {
  /** Base address of the DAVE server, for example `https://dave.example.com`. */
  url: string;
  token: string;
  timeoutMs: number;
}

const EVENTS_PATH = "api/v1/events";
const TEMPORARY_STATUSES = new Set([408, 429]);

export function createHttpTransport({ url, token, timeoutMs }: HttpTransportOptions): Transport {
  const endpoint = new URL(EVENTS_PATH, url.endsWith("/") ? url : `${url}/`);
  if (endpoint.protocol !== "https:" && endpoint.protocol !== "http:") {
    throw new TypeError("url must use http or https");
  }
  if (endpoint.username !== "" || endpoint.password !== "") {
    throw new TypeError("url must not contain credentials");
  }
  // Checked here because fetch would repeat an invalid token in its error message.
  if (!/^[\x21-\x7e]+$/.test(token)) {
    throw new TypeError("token must contain only visible ASCII characters");
  }

  return {
    async send(event) {
      let response: Response;
      try {
        response = await fetch(endpoint, {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/cloudevents+json",
          },
          body: JSON.stringify(event),
          redirect: "manual",
          signal: AbortSignal.timeout(timeoutMs),
        });
        await response.body?.cancel();
      } catch (error) {
        return { status: "retry", reason: networkReason(error) };
      }

      if (response.ok) return { status: "accepted" };
      const reason = `HTTP ${response.status}`;
      const temporary = response.status >= 500 || TEMPORARY_STATUSES.has(response.status);
      return { status: temporary ? "retry" : "rejected", reason };
    },
  };
}

/** fetch hides the useful detail, such as ECONNREFUSED, in the error cause. */
function networkReason(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const { cause } = error;
  const code = cause instanceof Error && "code" in cause ? ` (${String(cause.code)})` : "";
  return error.message + code;
}
