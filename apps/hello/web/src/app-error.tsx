import { useHelloTranslation } from "@hello/i18n";
import { Button, Notice } from "./ui/index.ts";

export function AppError({ reset }: { reset: () => void }) {
  const t = useHelloTranslation();
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Notice state="error">
        <span>{t("app.unexpectedError")}</span>
        <Button type="button" tone="secondary" onClick={reset}>
          {t("app.retry")}
        </Button>
      </Notice>
    </main>
  );
}
