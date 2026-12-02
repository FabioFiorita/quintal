import { z } from "zod";
import { pages } from "../../site.ts";

export const errorContextSchema = z.object({
  where: z.enum(["page", "promise"]),
  page: z.enum(pages),
});
export type ErrorContext = z.infer<typeof errorContextSchema>;

export interface ErrorReport extends ErrorContext {
  readonly error: Error;
}

export interface ErrorReporting {
  report(error: unknown, context: ErrorContext): void;
}

export function asError(error: unknown): Error {
  if (error instanceof Error) return error;
  return new Error(typeof error === "string" ? error : "A value that isn't an Error was thrown.");
}

export function createErrorReporting(record: (report: ErrorReport) => void): ErrorReporting {
  return {
    report: (error, context) =>
      record({ error: asError(error), ...errorContextSchema.parse(context) }),
  };
}
