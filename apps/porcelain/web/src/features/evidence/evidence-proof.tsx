import { useMedia } from "@porcelain/client";
import { mediaSides, type Evidence } from "@porcelain/contracts";
import { useMediaQuery } from "@quintal/ui/web";
import { useState } from "react";
import { Loaded } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Comparison } from "@/ui/comparison.tsx";
import { useKept } from "@/ui/hooks/use-kept.ts";
import { TwinPlayer, twinLayouts } from "@/ui/twin-player.tsx";
import { evidenceMedia } from "./media.ts";

export function EvidenceProof({ item }: { item: Evidence }) {
  const { topicId } = usePlace();
  const ticket = useMedia(topicId);
  const text = [item.caption, item.note].filter(Boolean);
  return (
    <div className="flex h-full flex-col">
      {text.length > 0 ? (
        <div className="max-h-1/3 shrink-0 overflow-y-auto px-4 pt-3.5 pb-1">
          {text.map((paragraph) => (
            <p key={paragraph} className="text-base not-first:text-muted-foreground">
              {paragraph}
            </p>
          ))}
        </div>
      ) : null}
      <div className="min-h-0 flex-1">
        {item.metric ? (
          <MetricProof metric={item.metric} />
        ) : (
          <Loaded query={ticket}>
            {(path) =>
              item.kind === "video" ? (
                <VideoProof item={item} ticket={path} onRetry={ticket.refetch} />
              ) : (
                <PictureProof item={item} ticket={path} />
              )
            }
          </Loaded>
        )}
      </div>
    </div>
  );
}

function VideoProof({
  item,
  ticket,
  onRetry,
}: {
  item: Evidence;
  ticket: string;
  onRetry: () => Promise<unknown>;
}) {
  const { t } = useLanguage();
  const wide = useMediaQuery("(min-width: 900px)");
  const [layout, setLayout] = useKept("porcelain.videos", twinLayouts);
  return (
    <TwinPlayer
      recordings={{
        before: evidenceMedia(ticket, item, "before"),
        after: evidenceMedia(ticket, item, "after"),
      }}
      layout={wide ? layout : "one"}
      onLayout={wide ? setLayout : undefined}
      onRetry={onRetry}
      words={{
        before: t("evidence.before"),
        after: t("evidence.after"),
        side: t("evidence.side"),
        play: t("evidence.play"),
        pause: t("evidence.pause"),
        position: t("evidence.position"),
        speed: t("evidence.speed"),
        missing: t("evidence.missing"),
        failed: t("evidence.failed"),
        retry: t("app.retry"),
        layout: t("evidence.layout"),
        beside: t("evidence.beside"),
        stacked: t("evidence.stacked"),
      }}
    />
  );
}

function PictureProof({ item, ticket }: { item: Evidence; ticket: string }) {
  const { t } = useLanguage();
  const [zoomed, setZoomed] = useState(false);
  const names = { before: t("evidence.before"), after: t("evidence.after") };
  const pictures = mediaSides.flatMap((side) => {
    const media = evidenceMedia(ticket, item, side);
    return media ? [{ name: names[side], look: media.look, src: media.src }] : [];
  });
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto p-4">
        <div
          className={
            zoomed ? "flex gap-4" : "grid items-start gap-4 wide:grid-flow-col wide:auto-cols-fr"
          }
        >
          {pictures.map(({ name, look, src }) => (
            <figure key={name} className={zoomed ? "shrink-0" : ""}>
              <figcaption className="pb-3 text-sm">
                <span className="block font-semibold">{name}</span>
                <span className="text-muted-foreground">{look}</span>
              </figcaption>
              <img
                src={src}
                alt={look || `${item.title}, ${name}`}
                className={`rounded-lg border bg-raised ${zoomed ? "max-w-none" : "w-full"}`}
              />
            </figure>
          ))}
        </div>
      </div>
      <div className="flex h-13 shrink-0 items-center border-t px-4">
        <Button compact aria-pressed={zoomed} onClick={() => setZoomed(!zoomed)}>
          {t(zoomed ? "evidence.fit" : "evidence.fullSize")}
        </Button>
      </div>
    </div>
  );
}

function MetricProof({ metric }: { metric: NonNullable<Evidence["metric"]> }) {
  const { t } = useLanguage();
  const { before, after, delta, unit } = metric;
  return (
    <div className="p-4">
      <p className="font-heading text-3xl font-semibold tabular-nums">{delta}</p>
      <div className="mt-5">
        <Comparison
          rows={[
            { name: t("evidence.before"), value: before, unit: unit ?? "", current: false },
            { name: t("evidence.after"), value: after, unit: unit ?? "", current: true },
          ]}
        />
      </div>
    </div>
  );
}
