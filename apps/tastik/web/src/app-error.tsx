import { useLanguage } from "./language.tsx";
import { Button } from "./ui/button.tsx";
import { Notice } from "./ui/notice.tsx";
import { AppPage } from "./app-page.tsx";

export function AppError({ reset }: { reset: () => void }) {
  const { t } = useLanguage();
  return (
    <AppPage title={t("app.unexpectedError")}>
      <Notice tone="alert">
        <p>{t("app.unexpectedErrorDetail")}</p>
        <Button tone="solid" type="button" onClick={reset}>
          {t("app.retry")}
        </Button>
      </Notice>
    </AppPage>
  );
}
