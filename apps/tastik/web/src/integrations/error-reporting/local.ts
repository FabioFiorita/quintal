import { createErrorReporting, type ErrorReport } from "./reports.ts";

export function createLocalErrorReporting() {
  const reports: ErrorReport[] = [];
  const reporting = createErrorReporting((report) => reports.push(report));
  const read = () =>
    reports.map(({ error, where, screen }) => ({ message: error.message, where, screen }));
  return { reporting, read };
}
