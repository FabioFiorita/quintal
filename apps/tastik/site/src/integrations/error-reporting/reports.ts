import type { ErrorReporting as ReportingFor } from "@quintal/integrations/error-reporting";
import { z } from "zod";
import { pages } from "../../site.ts";

export const errorContextSchema = z.object({
  where: z.enum(["page", "promise"]),
  page: z.enum(pages),
});
export type ErrorContext = z.infer<typeof errorContextSchema>;

export type ErrorReporting = ReportingFor<ErrorContext>;
