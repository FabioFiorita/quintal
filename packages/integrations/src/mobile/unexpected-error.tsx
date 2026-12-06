import { ErrorState, useReportOnce } from "@quintal/ui/mobile";
import type { ErrorReporting } from "./error-reporting.ts";

/**
 * The screen a phone app shows when a screen crashes: it reports the error once, names it
 * only in builds that pass errorDetail (development and preview), and offers Try again.
 */
export function UnexpectedErrorScreen({
  error,
  retry,
  reporting,
  errorDetail,
  title,
  retryLabel,
}: {
  error: Error;
  retry: () => Promise<void>;
  reporting: ErrorReporting;
  errorDetail?: (error: Error) => string;
  title: string;
  retryLabel: string;
}) {
  useReportOnce(error, (value) => reporting.report(value, { where: "screen", fatal: false }));
  return (
    <ErrorState
      title={title}
      detail={errorDetail?.(error)}
      retryLabel={retryLabel}
      onRetry={() => void retry()}
    />
  );
}
