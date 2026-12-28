import { evidenceMedia, useMedia } from "@porcelain/client";
import { mediaSides, type Evidence, type MediaSide } from "@porcelain/contracts";
import { useState } from "react";
import { useConnection } from "../../kept.ts";
import { useLanguage } from "../../language.ts";
import { Comparison, Picture, Player, Segments, View, Words } from "../../ui/index.ts";
import { Loaded } from "../loaded.tsx";

export function EvidenceView({ item }: { item: Evidence }) {
  const { title, caption, note, metric } = item;
  return (
    <View gap="regular">
      <View gap="tight">
        <Words size="large" face="heading" heading>
          {title}
        </Words>
        {caption ? <Words tone="quiet">{caption}</Words> : null}
        {note ? <Words size="small">{note}</Words> : null}
      </View>
      {metric ? <Numbers metric={metric} /> : <Media item={item} />}
    </View>
  );
}

function Media({ item }: { item: Evidence }) {
  const { t } = useLanguage();
  const ticket = useMedia(item.topicId);
  const [shown, setShown] = useState<MediaSide>(item.after ? "after" : "before");
  const names = { before: t("evidence.before"), after: t("evidence.after") };
  return (
    <>
      <Segments
        tall
        label={t("evidence.side")}
        value={shown}
        onChange={setShown}
        options={mediaSides.map((value) => ({ value, label: names[value] }))}
      />
      <Loaded query={ticket}>
        {(path) => {
          const media = evidenceMedia(path, item, shown);
          if (!media) return <Words tone="quiet">{t("evidence.missing")}</Words>;
          return (
            <>
              {item.kind === "video" ? (
                <Video item={item} ticket={path} shown={shown} onRetry={ticket.refetch} />
              ) : (
                <Picture look="fit" src={media.src} label={`${item.title}, ${names[shown]}`} />
              )}
              {media.look ? (
                <Words size="small" tone="quiet">
                  {media.look}
                </Words>
              ) : null}
            </>
          );
        }}
      </Loaded>
    </>
  );
}

function Video({
  item,
  ticket,
  shown,
  onRetry,
}: {
  item: Evidence;
  ticket: string;
  shown: MediaSide;
  onRetry: () => Promise<unknown>;
}) {
  const { t } = useLanguage();
  const connection = useConnection();
  const [tries, setTries] = useState(0);
  const before = evidenceMedia(ticket, item, "before");
  const after = evidenceMedia(ticket, item, "after");
  return (
    <Player
      key={tries}
      address={connection?.address ?? ""}
      recordings={{ ...(before ? { before } : {}), ...(after ? { after } : {}) }}
      shown={shown}
      label={item.title}
      words={{
        play: t("phone.play"),
        pause: t("phone.pause"),
        position: t("evidence.position"),
        speed: t("evidence.speed"),
        failed: t("evidence.failed"),
        retry: t("app.retry"),
      }}
      onRetry={() => void onRetry().then(() => setTries(tries + 1))}
    />
  );
}

function Numbers({ metric }: { metric: NonNullable<Evidence["metric"]> }) {
  const { t } = useLanguage();
  const { before, after, delta, unit = "" } = metric;
  return (
    <View gap="large">
      <Words size="huge" face="heading" even>
        {delta}
      </Words>
      <Comparison
        rows={[
          { name: t("evidence.before"), value: before, unit, current: false },
          { name: t("evidence.after"), value: after, unit, current: true },
        ]}
      />
    </View>
  );
}
