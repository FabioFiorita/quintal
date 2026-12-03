import { createErrorReporting, type ErrorReport } from "./reports.ts";

export function createLocalErrorReporting(onReport?: (report: ErrorReport) => void) {
  const reports: ErrorReport[] = [];
  const reporting = createErrorReporting((report) => {
    reports.push(report);
    onReport?.(report);
  });
  const read = () =>
    reports.map(({ error, where, fatal }) => ({ message: error.message, where, fatal }));
  return { reporting, read };
}
