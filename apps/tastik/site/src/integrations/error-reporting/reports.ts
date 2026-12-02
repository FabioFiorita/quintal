import { z } from "zod";

const placeSchema = z.enum(["page", "promise"]);
export type ErrorPlace = z.infer<typeof placeSchema>;

export interface ErrorReport {
  readonly error: Error;
  readonly where: ErrorPlace;
}

export interface ErrorReporting {
  report(error: unknown, where: ErrorPlace): void;
}

export function asError(error: unknown): Error {
  if (error instanceof Error) return error;
  return new Error(typeof error === "string" ? error : "A value that isn't an Error was thrown.");
}

export function createErrorReporting(record: (report: ErrorReport) => void): ErrorReporting {
  return {
    report: (error, where) => record({ error: asError(error), where: placeSchema.parse(where) }),
  };
}
