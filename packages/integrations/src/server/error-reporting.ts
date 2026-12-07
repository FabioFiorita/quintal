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
    throw error;
  }
}
