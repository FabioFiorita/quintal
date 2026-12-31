import { surprisesByKind } from "@porcelain/client";
import type { Changes, Surprise, TopicDetail } from "@porcelain/contracts";
import { Fragment } from "react";
import { Answering, DeliveryState, Messages } from "@/features/comments/thread.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Row } from "@/ui/row.tsx";

export function Surprises({
  detail,
  related,
}: {
  detail: TopicDetail;
  related: Changes["related"];
}) {
  const { t } = useLanguage();
  const { place, show } = usePlace();
  const standing = surprisesByKind(t, related?.surprises ?? [], detail.comments);
  if (standing.length === 0) return null;
  const isOpen = ({ path, side, line }: Surprise) =>
    place.path === path && place.from === line && (place.side ?? "after") === side;
  const open = ({ path, side, line }: Surprise) =>
    show({ path, from: line, ...(side === "before" ? { side } : {}) });
  return (
    <section
      aria-label={t("surprises.title")}
      className="rounded-xl border bg-raised p-1.5 shadow-key"
    >
      {standing.map(({ kind, title, lines }) => (
        <Fragment key={kind}>
          {lines.map(({ opinion, ...line }) => (
            <Fragment key={line.text}>
              <Row selected={isOpen(line)} onClick={() => open(line)} className="py-1.5">
                <span className="text-pretty">
                  <span className="mr-1 font-medium text-amber-ink">{title}</span> {line.text}
                </span>
              </Row>
              {opinion ? (
                <div className="flex max-w-2xl flex-col gap-3 px-3 pt-1 pb-4">
                  <Messages comment={opinion} onlyAnswers />
                  <DeliveryState comment={opinion} />
                  <Answering comment={opinion} />
                </div>
              ) : null}
            </Fragment>
          ))}
        </Fragment>
      ))}
      {detail.topic.asked ? null : (
        <p className="px-3 pt-1 pb-1.5 text-xs text-pretty text-muted-foreground">
          {t("surprises.noRequest")}
        </p>
      )}
    </section>
  );
}
