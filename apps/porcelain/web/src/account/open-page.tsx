import { useComputers, useOpenComputer } from "@porcelain/client/account";
import { useWhenReady } from "@quintal/ui/web";
import { getRouteApi } from "@tanstack/react-router";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Frame } from "./frame.tsx";
import { ToComputers } from "./problem-pages.tsx";
import { Problem } from "./problem.tsx";

const route = getRouteApi("/signedIn/open/$computerId");

const go = (address: string) => window.location.replace(address);

export function OpenPage() {
  const { t } = useLanguage();
  const { computerId } = route.useParams();
  const { data: computers, error } = useComputers();
  const { mutate: open, error: refused, isPending } = useOpenComputer();
  const computer = computers?.find(({ id }) => id === computerId);
  const online = computer?.online ?? false;

  const openIt = () => open(computerId, { onSuccess: go });
  useWhenReady(online ? computerId : undefined, openIt);

  if (!computers) {
    if (!error) return <div aria-busy="true" className="h-dvh bg-background" />;
    return (
      <Frame title={t("error.title")}>
        <Problem error={error} />
      </Frame>
    );
  }
  if (!computer) {
    return (
      <Frame title={t("account.gone.title")}>
        <ToComputers />
      </Frame>
    );
  }
  const { name } = computer;
  if (!online) {
    return (
      <Frame title={t("account.waiting.title", { name })} body={t("account.waiting.body")}>
        <ToComputers />
      </Frame>
    );
  }
  return (
    <Frame title={t("account.opening", { name })}>
      {refused ? (
        <Problem
          error={refused}
          action={
            <Button compact loading={isPending} onClick={openIt}>
              {t("app.retry")}
            </Button>
          }
        />
      ) : null}
      <ToComputers />
    </Frame>
  );
}
