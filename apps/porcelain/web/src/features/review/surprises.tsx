import { surprisesByKind } from "@porcelain/client";
import type { Changes, Surprise, TopicDetail } from "@porcelain/contracts";
import { Fragment } from "react";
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
  if (!related?.surprises?.length) return null;
  const isOpen = ({ path, side, line }: Surprise) =>
    place.path === path && place.from === line && (place.side ?? "after") === side;
  const open = ({ path, side, line }: Surprise) =>
    show({ path, from: line, ...(side === "before" ? { side } : {}) });
  return (
    <section
      aria-label={t("surprises.title")}
      className="rounded-xl border bg-raised p-1.5 shadow-key"
    >
      {surprisesByKind(t, related.surprises).map(({ kind, title, lines }) => (
        <Fragment key={kind}>
          {lines.map((line) => (
            <Row
              key={line.text}
              selected={isOpen(line)}
              onClick={() => open(line)}
              className="py-1.5"
            >
              <span className="text-pretty">
                <span className="mr-1 font-medium text-amber-ink">{title}</span> {line.text}
              </span>
            </Row>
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
