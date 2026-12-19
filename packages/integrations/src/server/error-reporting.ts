import { z } from "zod";
import type { ErrorReporting } from "../error-reporting/reports.ts";

export const serverErrorContextSchema = z.object({
  where: z.enum(["request", "job"]),
  task: z
    .string()
    .min(1)
    .max(200)
    .describe(
      "The route pattern with its method, such as GET /api/medicines/:id, or the job's name.",
    ),
});
export type ServerErrorContext = z.infer<typeof serverErrorContextSchema>;
export type ServerErrorReporting = ErrorReporting<ServerErrorContext>;

const causeDepth = 5;

function errorType(error: Error) {
  const constructorName = error.constructor?.name;
  if (error.name && error.name !== "Error") return error.name;
  return constructorName && constructorName !== "Object" ? constructorName : "Error";
}

function framesAfterMessage(error: Error) {
  const { stack, message } = error;
  if (typeof stack !== "string") return [];
  const start = message === "" ? stack.indexOf("\n") : stack.indexOf(message);
  if (start < 0) return [];
  return stack
    .slice(message === "" ? start : start + message.length)
    .split("\n")
    .filter((line) => /^\s+at /.test(line));
}

function standIn(error: unknown, depth: number): Error {
  if (!(error instanceof Error)) {
    return Object.assign(new Error(), { name: typeof error, stack: typeof error });
  }
  const type = errorType(error);
  const stand = Object.assign(new Error(), {
    name: type,
    stack: [type, ...framesAfterMessage(error)].join("\n"),
  });
  if (error.cause !== undefined && depth < causeDepth)
    stand.cause = standIn(error.cause, depth + 1);
  return stand;
}

export function reportableError(error: unknown): Error {
  return standIn(error, 0);
}

export function errorTypes(error: unknown) {
  const types: string[] = [];
  for (let current: unknown = reportableError(error); current instanceof Error;) {
    types.push(current.name);
    current = current.cause;
  }
  const [type = "Error", ...causes] = types;
  return { type, causes };
}

const reportedRequestErrors = new WeakSet<object>();

export function reportRequestError(
  reporting: ServerErrorReporting,
  request: { readonly method: string; readonly routePath: string },
  error: unknown,
) {
  if (typeof error === "object" && error !== null) {
    if (reportedRequestErrors.has(error)) return;
    reportedRequestErrors.add(error);
  }
  reporting.report(error, { where: "request", task: `${request.method} ${request.routePath}` });
}

export function reportJobError(reporting: ServerErrorReporting, job: string, error: unknown) {
  reporting.report(error, { where: "job", task: job });
}

export async function runReportedJob<Result>(
  reporting: ServerErrorReporting,
  job: string,
  run: () => Promise<Result>,
): Promise<Result> {
  try {
    return await run();
  } catch (error) {
    reportJobError(reporting, job, error);
    throw reportableError(error);
  }
}

export function keepValuesOutOfLogs(log: Pick<Console, "error" | "warn"> = console) {
  for (const level of ["error", "warn"] as const) {
    const write = log[level].bind(log);
    log[level] = (...entries: unknown[]) =>
      write(
        ...entries.map((entry) =>
          typeof entry === "object" && entry !== null ? reportableError(entry) : entry,
        ),
      );
  }
}
