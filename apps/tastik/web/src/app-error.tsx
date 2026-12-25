import { useLanguage } from "./language.tsx";
import { RetryNote } from "./retry-note.tsx";
import { AppPage } from "./app-page.tsx";

export function AppError({ reset }: { reset: () => void }) {
  const { t } = useLanguage();
  return (
    <AppPage title={t("app.unexpectedError")}>
      <RetryNote message={t("app.unexpectedErrorDetail")} onRetry={reset} />
    </AppPage>
  );
}
