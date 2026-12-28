import { evidenceMedia, useMedia } from "@porcelain/client";
import type { Evidence } from "@porcelain/contracts";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { PlayIcon, TimerIcon } from "@/ui/icons.ts";
import { reveal } from "@/ui/reveal.ts";
import { Row } from "@/ui/row.tsx";

export function EvidenceTiles({ evidence }: { evidence: readonly Evidence[] }) {
  const { t } = useLanguage();
  const { place, show } = usePlace();
  if (evidence.length === 0) return null;
  return (
    <ul
      aria-label={t("review.evidence")}
      className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-1.5"
    >
      {evidence.map((item) => (
        <li
          key={item.id}
          ref={item.id === place.evidence ? reveal : undefined}
          className="scroll-my-2"
        >
          <Row
            selected={item.id === place.evidence && !place.path}
            title={item.caption || undefined}
            onClick={() => show({ scope: place.scope, claim: place.claim, evidence: item.id })}
            className="h-full items-center gap-3 border bg-paper p-1.5 pr-3"
          >
            <Thumbnail item={item} />
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 leading-snug font-medium">{item.title}</span>
              <Kind item={item} />
            </span>
          </Row>
        </li>
      ))}
    </ul>
  );
}

function Thumbnail({ item }: { item: Evidence }) {
  const { data: ticket } = useMedia(item.topicId);
  if (item.kind === "metric") {
    return (
      <span className="grid h-12 w-16 shrink-0 place-items-center rounded-md bg-pick text-muted-foreground">
        <TimerIcon aria-hidden="true" className="size-5" />
      </span>
    );
  }
  const side = item.after ? "after" : "before";
  const picture = ticket === undefined ? undefined : evidenceMedia(ticket, item, side)?.still;
  return (
    <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-md border bg-sunk">
      {picture ? (
        <img src={picture} alt="" className="size-full object-cover object-top" loading="lazy" />
      ) : null}
      {item.kind === "video" ? (
        <span className="absolute right-1 bottom-1 grid size-4.5 place-items-center rounded-full bg-foreground/85 text-paper">
          <PlayIcon aria-hidden="true" className="size-2.5 fill-current" />
        </span>
      ) : null}
    </span>
  );
}

function Kind({ item: { kind, metric, groupTitle } }: { item: Evidence }) {
  const { t } = useLanguage();
  const what = metric ? (
    <span className="font-semibold text-foreground tabular-nums">{metric.delta}</span>
  ) : (
    t(kind === "video" ? "evidence.video" : "evidence.picture")
  );
  return (
    <span className="mt-0.5 flex gap-2.5 truncate text-xs text-muted-foreground">
      <span>{what}</span>
      {groupTitle ? <span className="truncate">{groupTitle}</span> : null}
    </span>
  );
}
