import { refusedWith, useMachine } from "@porcelain/client";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { desktop } from "@/desktop.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Lonely } from "./lonely.tsx";

export function Gate({
  stranger,
  unreachable,
  children,
}: {
  stranger: ReactNode;
  unreachable?: ReactNode;
  children: ReactNode;
}) {
  const { data, error, errorUpdateCount, failureCount } = useMachine();
  if (refusedWith(error, "not_connected")) return stranger;
  if (data) return children;
  if (errorUpdateCount + failureCount === 0)
    return <div aria-busy="true" className="min-h-dvh bg-background" />;
  return unreachable ?? <Unreachable />;
}

function Unreachable() {
  const { t } = useLanguage();
  const { isFetching, refetch } = useMachine();
  return (
    <Lonely title={t("unreachable.title")} body={t("unreachable.body")}>
      <div className="flex flex-wrap gap-2">
        <Button variant="default" loading={isFetching} onClick={() => void refetch()}>
          {t("app.retry")}
        </Button>
        {desktop ? <Button render={<Link to="/settings" />}>{t("view.settings")}</Button> : null}
      </div>
    </Lonely>
  );
}
