import type { Alert } from "@porcelain/client";
import { Fragment } from "react";
import { AlertWords } from "@/features/comments/alert.tsx";
import { Answering, DeliveryState, Messages } from "@/features/comments/thread.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Row } from "@/ui/row.tsx";

export function Surprises({ alerts, asked }: { alerts: readonly Alert[]; asked: boolean }) {
  const { t } = useLanguage();
  const { place, show } = usePlace();
  if (alerts.length === 0) return null;
  const isOpen = ({ path, side, line }: Alert) =>
    place.path === path && place.from === line && (place.side ?? "after") === side;
  const open = ({ path, side, line }: Alert) =>
    show({ path, from: line, ...(side === "before" ? { side } : {}) });
  return (
    <section
      aria-label={t("surprises.title")}
      className="rounded-xl border bg-raised p-1.5 shadow-key"
    >
      {alerts.map((alert) => (
        <Fragment key={alert.text}>
          <Row selected={isOpen(alert)} onClick={() => open(alert)} className="py-1.5">
            <AlertWords {...alert} />
          </Row>
          {alert.opinion ? (
            <div className="flex max-w-2xl flex-col gap-3 px-3 pt-1 pb-4">
              <Messages comment={alert.opinion} onlyAnswers />
              <DeliveryState comment={alert.opinion} />
              <Answering comment={alert.opinion} />
            </div>
          ) : null}
        </Fragment>
      ))}
      {asked ? null : (
        <p className="px-3 pt-1 pb-1.5 text-xs text-pretty text-muted-foreground">
          {t("surprises.noRequest")}
        </p>
      )}
    </section>
  );
}
