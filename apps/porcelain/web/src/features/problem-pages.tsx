import { Link, useRouter } from "@tanstack/react-router";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Frame } from "./frame.tsx";

export function ErrorPage() {
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <Frame title={t("error.title")} body={t("error.body")}>
      <Button variant="default" className="self-start" onClick={() => void router.invalidate()}>
        {t("app.retry")}
      </Button>
    </Frame>
  );
}

export function NotFoundPage() {
  const { t } = useLanguage();
  return (
    <Frame title={t("lost.title")} body={t("lost.body")}>
      <Button variant="default" className="self-start" render={<Link to="/" />}>
        {t("lost.back")}
      </Button>
    </Frame>
  );
}
