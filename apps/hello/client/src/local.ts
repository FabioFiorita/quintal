import {
  createGreetingSchema,
  greetingSchema,
  greetingsSchema,
  type CreateGreeting,
  type Greeting,
} from "@hello/contracts";
import type { HelloClient } from "./client.ts";
import { HelloApiError, HelloContractError } from "./errors.ts";

export interface HelloClientSources {
  now(): string;
  newId(): string;
}

type Operation = keyof HelloClient;

export function createLocalHelloClient(sources: Partial<HelloClientSources> = {}) {
  const greetings: Greeting[] = [];
  const nextCall = new Map<Operation, () => Promise<void>>();

  function setNext(operation: Operation, action: () => Promise<void>) {
    if (nextCall.has(operation)) throw new Error(`A ${operation} control is already queued.`);
    nextCall.set(operation, action);
  }

  async function runNext(operation: Operation) {
    const action = nextCall.get(operation);
    nextCall.delete(operation);
    await action?.();
  }

  return {
    holdNext(operation: Operation) {
      const { promise, resolve } = Promise.withResolvers<void>();
      setNext(operation, () => promise);
      return resolve;
    },
    failNext(operation: Operation, error: Error) {
      setNext(operation, () => Promise.reject(error));
    },
    async listGreetings(signal?: AbortSignal) {
      signal?.throwIfAborted();
      await runNext("listGreetings");
      signal?.throwIfAborted();
      const newest = greetings.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
      return greetingsSchema.parse(newest.slice(0, 50));
    },
    async createGreeting(input: CreateGreeting) {
      await runNext("createGreeting");
      const result = createGreetingSchema.safeParse(input);
      if (!result.success) throw new HelloApiError(400, { error: "invalid_greeting" });
      const { name } = result.data;
      const greeting = {
        id: sources.newId?.() ?? crypto.randomUUID(),
        name,
        message: `Hello, ${name}!`,
        createdAt: sources.now?.() ?? new Date().toISOString(),
      };
      const parsed = greetingSchema.safeParse(greeting);
      if (!parsed.success) throw new HelloContractError(201, parsed.error);
      greetings.unshift(greeting);
      return parsed.data;
    },
  } satisfies HelloClient & {
    holdNext(operation: Operation): () => void;
    failNext(operation: Operation, error: Error): void;
  };
}
