import { sitePages } from "@capshug/i18n/site";
import type { ErrorReporting as ReportingFor } from "@quintal/integrations/error-reporting";
import { z } from "zod";

export const errorContextSchema = z.object({
  where: z.enum(["page", "promise"]),
  page: z.enum(sitePages),
});
export type ErrorContext = z.infer<typeof errorContextSchema>;

export type ErrorReporting = ReportingFor<ErrorContext>;
