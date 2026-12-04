import type { ErrorReporting as ReportingFor } from "@quintal/integrations/error-reporting";
import { z } from "zod";
import { screens } from "../../screens.ts";

export const errorContextSchema = z.object({
  where: z.enum(["screen", "window", "promise"]),
  screen: z.enum([...screens, "unknown"]),
});
export type ErrorContext = z.infer<typeof errorContextSchema>;

export type ErrorReporting = ReportingFor<ErrorContext>;
