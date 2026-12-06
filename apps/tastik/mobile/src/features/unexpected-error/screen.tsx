import { UnexpectedErrorScreen as SharedScreen } from "@quintal/integrations/mobile/unexpected-error";
import type { ErrorBoundaryProps } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";

export function UnexpectedErrorScreen(props: ErrorBoundaryProps) {
  const { t } = useLanguage();
  const { reporting, errorDetail } = useIntegrations();
  return (
    <SharedScreen
      {...props}
      reporting={reporting}
      errorDetail={errorDetail}
      title={t("app.unexpectedError")}
      retryLabel={t("app.retry")}
    />
  );
}
