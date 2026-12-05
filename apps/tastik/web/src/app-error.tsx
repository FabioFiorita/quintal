import { useLanguage } from "./language.tsx";
import { Alert, AlertAction, AlertDescription } from "@quintal/ui/shadcn/alert";
import { Button } from "@quintal/ui/shadcn/button";
import { AppPage } from "./app-page.tsx";

export function AppError({ reset }: { reset: () => void }) {
  const { t } = useLanguage();
  return (
    <AppPage title={t("app.unexpectedError")}>
      <Alert variant="destructive">
        <AlertDescription>{t("app.unexpectedErrorDetail")}</AlertDescription>
        <AlertAction>
          <Button size="sm" type="button" onClick={reset}>
            {t("app.retry")}
          </Button>
        </AlertAction>
      </Alert>
    </AppPage>
  );
}
