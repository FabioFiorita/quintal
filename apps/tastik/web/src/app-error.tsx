import { useLanguage } from "./language.tsx";
import { Button } from "./ui/button.tsx";
import { Notice } from "./ui/notice.tsx";
import { Page } from "./ui/page.tsx";

export function AppError({ reset }: { reset: () => void }) {
  const { t } = useLanguage();
  return (
    <Page title={t("app.unexpectedError")}>
      <Notice tone="alert">
        <p>{t("app.unexpectedErrorDetail")}</p>
        <Button tone="solid" type="button" onClick={reset}>
          {t("app.retry")}
        </Button>
      </Notice>
    </Page>
  );
}
