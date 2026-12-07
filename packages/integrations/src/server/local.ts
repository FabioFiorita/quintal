import { createLocalErrorReporting, errorDetail } from "../error-reporting/local.ts";
import { asError } from "../error-reporting/reports.ts";
import { serverErrorContextSchema } from "./error-reporting.ts";

export function createLocalServerErrorReporting(
  log: (line: string) => void = (line) => console.error(line),
) {
  return createLocalErrorReporting(serverErrorContextSchema, ({ error, where, task }) =>
    log(`Error in ${where} ${task}: ${errorDetail(asError(error))}`),
  );
}
