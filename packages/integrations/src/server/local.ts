import { createErrorReporting } from "../error-reporting/reports.ts";
import {
  errorTypes,
  serverErrorContextSchema,
  type ServerErrorContext,
  type ServerErrorReporting,
} from "./error-reporting.ts";

type LocalServerReport = ServerErrorContext & ReturnType<typeof errorTypes>;

export function createLocalServerErrorReporting(
  log: (line: string) => void = (line) => console.error(line),
) {
  const reports: LocalServerReport[] = [];
  const reporting: ServerErrorReporting = createErrorReporting(
    serverErrorContextSchema,
    ({ error, where, task }) => {
      const report = { ...errorTypes(error), where, task };
      reports.push(report);
      const causes = report.causes.length > 0 ? ` (caused by ${report.causes.join(", ")})` : "";
      log(`${report.type} in ${where} ${task}${causes}`);
    },
  );
  return { reporting, read: () => reports.map((report) => ({ ...report })) };
}
