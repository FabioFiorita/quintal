import { refusedWith, useMachine } from "@porcelain/client";
import type { ReactNode } from "react";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Lonely } from "./lonely.tsx";

export function Gate({ stranger, children }: { stranger: ReactNode; children: ReactNode }) {
  const { t } = useLanguage();
  const { data, error, errorUpdateCount, isFetching, refetch } = useMachine();
  if (refusedWith(error, "not_connected")) return stranger;
  if (data) return children;
  if (errorUpdateCount === 0) return <div aria-busy="true" className="min-h-dvh bg-background" />;
  return (
    <Lonely title={t("unreachable.title")} body={t("unreachable.body")}>
      <Button variant="default" loading={isFetching} onClick={() => void refetch()}>
        {t("app.retry")}
      </Button>
    </Lonely>
  );
}
