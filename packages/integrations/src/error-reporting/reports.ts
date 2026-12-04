import type { ZodObject, z } from "zod";

export interface ErrorReporting<Context> {
  report(error: unknown, context: Context): void;
}

export type ErrorReport<Context> = Context & { readonly error: Error };

export function asError(error: unknown): Error {
  if (error instanceof Error) return error;
  return new Error(typeof error === "string" ? error : "A value that isn't an Error was thrown.");
}

export function createErrorReporting<Schema extends ZodObject>(
  contextSchema: Schema,
  record: (report: ErrorReport<z.infer<Schema>>) => void,
): ErrorReporting<z.infer<Schema>> {
  return {
    report: (error, context) => record({ ...contextSchema.parse(context), error: asError(error) }),
  };
}
