import type { z } from "zod";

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

export function stopIfAborted(signal: AbortSignal | undefined) {
  if (signal?.aborted) throw signal.reason ?? new Error("The request was aborted.");
}

export function checkedOutput<Schema extends z.ZodType>(
  schema: Schema,
  value: unknown,
  malformed: (cause: unknown) => Error,
): z.output<Schema> {
  const result = schema.safeParse(value);
  if (!result.success) throw malformed(result.error);
  return result.data;
}

export function memoryStorage(saved: Readonly<Record<string, string>> = {}) {
  const values = new Map(Object.entries(saved));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}
