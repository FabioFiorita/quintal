import type { ErrorReporting } from "./error-reporting.ts";

export function reportUncaughtErrors(reporting: ErrorReporting) {
  const previous = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, fatal) => {
    reporting.report(error, { where: "app", fatal: fatal ?? false });
    previous(error, fatal);
  });
}
