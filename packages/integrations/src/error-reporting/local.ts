import type { ZodObject, z } from "zod";
import { createErrorReporting, type ErrorReport } from "./reports.ts";

export function createLocalErrorReporting<Schema extends ZodObject>(
  contextSchema: Schema,
  onReport?: (report: ErrorReport<z.infer<Schema>>) => void,
) {
  const reports: ErrorReport<z.infer<Schema>>[] = [];
  const reporting = createErrorReporting(contextSchema, (report) => {
    reports.push(report);
    onReport?.(report);
  });
  const read = () =>
    reports.map(({ error, ...context }) => ({ message: error.message, ...context }));
  return { reporting, read };
}

export function errorDetail(error: Error) {
  return `${error.name}: ${error.message}`;
}
