import { createErrorReporting, type ErrorReport } from "./reports.ts";

export function createLocalErrorReporting() {
  const reports: ErrorReport[] = [];
  const reporting = createErrorReporting((report) => reports.push(report));
  const read = () =>
    reports.map(({ error, where, page }) => ({ message: error.message, where, page }));
  return { reporting, read };
}
