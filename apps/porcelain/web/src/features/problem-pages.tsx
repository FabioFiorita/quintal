import { Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Lonely } from "./pairing/lonely.tsx";

export function ErrorPage({ reset }: ErrorComponentProps) {
  const { t } = useLanguage();
  return (
    <Lonely title={t("error.title")} body={t("error.body")}>
      <Button variant="default" onClick={reset}>
        {t("app.retry")}
      </Button>
    </Lonely>
  );
}

export function NotFoundPage() {
  const { t } = useLanguage();
  return (
    <Lonely title={t("lost.title")} body={t("lost.body")}>
      <Button variant="default" render={<Link to="/" />}>
        {t("lost.back")}
      </Button>
    </Lonely>
  );
}
