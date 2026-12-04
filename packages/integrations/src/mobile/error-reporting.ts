import type { ErrorReporting as ReportingFor } from "../error-reporting/reports.ts";
import { z } from "zod";

export const errorContextSchema = z.object({
  where: z.enum(["screen", "app"]),
  fatal: z.boolean(),
});
export type ErrorContext = z.infer<typeof errorContextSchema>;

export type ErrorReporting = ReportingFor<ErrorContext>;
