import { createErrorReporting, type ErrorReport } from "./reports.ts";

export function createLocalErrorReporting() {
  const reports: ErrorReport[] = [];
  const reporting = createErrorReporting((report) => reports.push(report));
  const read = () => reports.map(({ error, where }) => ({ message: error.message, where }));
  return { reporting, read };
}
