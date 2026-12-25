import { ErrorState, useScreenLanguage, useWhenReady } from "@quintal/ui/mobile";
import type { ErrorReporting } from "./error-reporting.ts";

export function UnexpectedErrorScreen({
  error,
  retry,
  reporting,
  errorDetail,
}: {
  error: Error;
  retry: () => Promise<void>;
  reporting: ErrorReporting;
  errorDetail?: (error: Error) => string;
}) {
  const { t } = useScreenLanguage();
  useWhenReady(error, (value) => reporting.report(value, { where: "screen", fatal: false }));
  return (
    <ErrorState
      title={t("app.unexpectedError")}
      detail={errorDetail?.(error)}
      onRetry={() => void retry()}
    />
  );
}
