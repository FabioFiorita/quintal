import { surprisesByKind } from "@porcelain/client";
import type { Changes, Surprise, TopicDetail } from "@porcelain/contracts";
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
      <h2 className="px-3 pt-2 text-base/6 font-semibold">{t("surprises.title")}</h2>
      {surprisesByKind(t, related.surprises).map(({ kind, title, lines }) => (
        <div key={kind}>
          <h3 className="pt-2 pl-3 text-xs font-medium text-amber-ink">{title}</h3>
          {lines.map((line) => (
            <Row
              key={line.text}
              selected={isOpen(line)}
              onClick={() => open(line)}
              className="py-1.5"
            >
              <span className="text-pretty">{line.text}</span>
            </Row>
          ))}
        </div>
      ))}
      {detail.topic.asked ? null : (
        <p className="px-3 pt-1 pb-1.5 text-xs text-pretty text-muted-foreground">
          {t("surprises.noRequest")}
        </p>
      )}
    </section>
  );
}
