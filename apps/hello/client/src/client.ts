import {
  greetingSchema,
  greetingsSchema,
  invalidGreetingSchema,
  type CreateGreeting,
  type InvalidGreeting,
} from "@hello/contracts";
import type { HelloApp } from "@hello/server";
import { hc } from "hono/client";

export class HelloApiError extends Error {
  readonly status: number;
  readonly body: InvalidGreeting;

  constructor(status: number, body: InvalidGreeting) {
    super(`Hello API returned HTTP ${status}: ${body.error}`);
    this.name = "HelloApiError";
    this.status = status;
    this.body = body;
  }
}

export class HelloContractError extends Error {
  readonly status: number;

  constructor(status: number, cause: unknown) {
    super(`Hello API response does not match the contract (HTTP ${status})`, { cause });
    this.name = "HelloContractError";
    this.status = status;
  }
}

interface ApiResponse {
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
}

async function readBody<T>(response: ApiResponse, schema: { parse(value: unknown): T }) {
  try {
    return schema.parse(await response.json());
  } catch (cause) {
    throw new HelloContractError(response.status, cause);
  }
}

async function readResponse<T>(response: ApiResponse, schema: { parse(value: unknown): T }) {
  if (!response.ok) {
    throw new HelloApiError(response.status, await readBody(response, invalidGreetingSchema));
  }
  return readBody(response, schema);
}

export function createHelloClient(baseUrl: string, options?: { fetch?: typeof fetch }) {
  const rpc = hc<HelloApp>(baseUrl, options);
  return {
    async listGreetings(signal?: AbortSignal) {
      const response = await rpc.greetings.$get(undefined, { init: { signal } });
      return readResponse(response, greetingsSchema);
    },
    async createGreeting(input: CreateGreeting) {
      const response = await rpc.greetings.$post({ json: input });
      return readResponse(response, greetingSchema);
    },
  };
}

export type HelloClient = ReturnType<typeof createHelloClient>;
