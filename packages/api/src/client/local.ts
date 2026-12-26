import type { z } from "zod";
import { CodedError } from "../contracts/rules.ts";
import type { ResponseFailures } from "./http.ts";

export function localControls<Operation extends string>() {
  const nextCall = new Map<Operation, () => Promise<void>>();

  function setNext(operation: Operation, action: () => Promise<void>) {
    if (nextCall.has(operation)) throw new Error(`A ${operation} control is already queued.`);
    nextCall.set(operation, action);
  }

  return {
    runNext: async (operation: Operation) => {
      const action = nextCall.get(operation);
      nextCall.delete(operation);
      await action?.();
    },
    holdNext: (operation: Operation) => {
      let resolve = () => {};
      const promise = new Promise<void>((done) => {
        resolve = done;
      });
      setNext(operation, () => promise);
      return resolve;
    },
    failNext: (operation: Operation, error: Error) => {
      setNext(operation, () => Promise.reject(error));
    },
  };
}

export function answersOf(
  { refused, malformed }: Omit<ResponseFailures<{ readonly error: string }>, "errorSchema">,
  inputCodes: readonly string[] = [],
) {
  return {
    parse: <Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> => {
      const result = schema.safeParse(input);
      if (result.success) return result.data;
      const code = result.error.issues.find(({ message }) => inputCodes.includes(message))?.message;
      throw refused(400, { error: code ?? "invalid_input" });
    },
    checked: <Schema extends z.ZodType>(schema: Schema, value: unknown): z.output<Schema> => {
      const result = schema.safeParse(value);
      if (!result.success) throw malformed(200, result.error);
      return result.data;
    },
    refusing: async <Result>(work: () => Promise<Result>): Promise<Result> => {
      try {
        return await work();
      } catch (error) {
        throw error instanceof CodedError ? refused(error.status, error.body) : error;
      }
    },
  };
}

export function memoryStorage(saved: Readonly<Record<string, string>> = {}) {
  const values = new Map(Object.entries(saved));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

export interface StartingPoint<Setup> {
  readonly group: string;
  readonly label: string;
  readonly look: string;
  readonly open?: (setup: Setup) => Promise<string | void>;
}

export type StartingPoints<Setup> = Readonly<Record<string, StartingPoint<Setup>>>;

export function startingPointMap(points: StartingPoints<never>) {
  return Object.fromEntries(
    Object.entries(points).map(([name, { group, label, look }]) => [
      name,
      `${group}: ${label}. ${look}`,
    ]),
  );
}
