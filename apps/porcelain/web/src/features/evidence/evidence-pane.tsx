import { useMedia } from "@porcelain/client";
import type { Evidence, TopicDetail } from "@porcelain/contracts";
import { useTwoPanes } from "@/features/topic/panes.ts";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { TimerIcon } from "@/ui/icons.ts";
import { Quiet } from "@/ui/notice.tsx";
import { Row } from "@/ui/row.tsx";
import { evidenceMedia } from "./media.ts";

export function EvidencePane({ detail: { topic, evidence } }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { place, show } = usePlace();
  const wide = useTwoPanes();
  const { data: ticket } = useMedia(topic.id);
  const selected = place.evidence ?? (wide ? evidence[0]?.id : undefined);
  const groups = Map.groupBy(evidence, ({ groupTitle }) => groupTitle);

  if (evidence.length === 0) {
    return (
      <Quiet title={t("evidence.none.title")}>
        <p className="text-muted-foreground">{t("evidence.none.body")}</p>
      </Quiet>
    );
  }
  return (
    <div className="h-full overflow-y-auto overscroll-contain px-2 py-3 wide:px-3">
      {[...groups].map(([title, items]) => (
        <section key={title} aria-label={title || t("view.evidence")} className="mb-4">
          {title ? (
            <h2 className="px-3 pt-1 pb-1.5 text-sm font-semibold text-muted-foreground">
              {title}
            </h2>
          ) : null}
          {items.map((item) => (
            <Row
              key={item.id}
              selected={item.id === selected}
              onClick={() => show({ evidence: item.id })}
              className="items-center gap-3.5"
            >
              <Thumbnail item={item} ticket={ticket} />
              <span className="flex-1">
                <span className="block truncate text-base font-medium">{item.title}</span>
                <span className="line-clamp-2 text-muted-foreground">{item.caption}</span>
              </span>
              <Kind item={item} />
            </Row>
          ))}
        </section>
      ))}
    </div>
  );
}

function Thumbnail({ item, ticket }: { item: Evidence; ticket: string | undefined }) {
  if (item.kind === "metric") {
    return (
      <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-pick text-muted-foreground">
        <TimerIcon aria-hidden="true" className="size-5" />
      </span>
    );
  }
  const side = item.after ? "after" : "before";
  const picture = ticket === undefined ? undefined : evidenceMedia(ticket, item, side)?.still;
  return picture ? (
    <img
      src={picture}
      alt=""
      className="size-12 shrink-0 rounded-lg border bg-sunk object-cover object-top"
    />
  ) : (
    <span className="size-12 shrink-0 rounded-lg border bg-sunk" />
  );
}

function Kind({ item: { kind, metric } }: { item: Evidence }) {
  const { t } = useLanguage();
  if (metric) {
    return (
      <span className="shrink-0 rounded-md bg-pick px-2 py-1 font-semibold tabular-nums">
        {metric.delta}
      </span>
    );
  }
  return (
    <span className="shrink-0 text-muted-foreground">
      {t(kind === "video" ? "evidence.video" : "evidence.picture")}
    </span>
  );
}
