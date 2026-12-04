import { createErrorReporting, type ErrorReport } from "./error-reporting.ts";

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

export function createLocalAnalytics<Entry extends { properties: object }, Analytics>(
  createAnalytics: (record: (entry: Entry) => void) => Analytics,
  onEntry?: (entry: Entry) => void,
) {
  const entries: Entry[] = [];
  const analytics = createAnalytics((entry) => {
    entries.push(entry);
    onEntry?.(entry);
  });
  const read = () => entries.map((entry) => ({ ...entry, properties: { ...entry.properties } }));
  return { analytics, read };
}
