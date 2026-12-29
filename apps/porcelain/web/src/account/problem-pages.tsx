import { Link, useRouter } from "@tanstack/react-router";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Frame } from "./frame.tsx";

export function ProblemPage() {
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <Frame title={t("error.title")} body={t("failure.unknown")}>
      <Button variant="default" className="self-start" onClick={() => void router.invalidate()}>
        {t("app.retry")}
      </Button>
    </Frame>
  );
}

export function LostPage() {
  const { t } = useLanguage();
  return (
    <Frame title={t("lost.title")}>
      <ToComputers />
    </Frame>
  );
}

export function ToComputers() {
  const { t } = useLanguage();
  return (
    <Button className="self-start" render={<Link to="/computers" />}>
      {t("account.computers")}
    </Button>
  );
}
