import type { ErrorBoundaryProps } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { ErrorState, useLanguage, useReportOnce } from "../../ui/index.ts";

export function UnexpectedErrorScreen({ error, retry }: ErrorBoundaryProps) {
  const { t } = useLanguage();
  const { reporting, errorDetail } = useIntegrations();
  useReportOnce(error, (value) => reporting.report(value, { where: "screen", fatal: false }));
  return (
    <ErrorState
      title={t("app.unexpectedError")}
      detail={errorDetail?.(error)}
      retryLabel={t("app.retry")}
      onRetry={() => void retry()}
    />
  );
}
