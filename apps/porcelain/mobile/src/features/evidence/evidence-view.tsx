import { evidenceMedia, useMedia } from "@porcelain/client";
import {
  type Comment,
  type Evidence,
  isSettled,
  type MediaSide,
  mediaSides,
} from "@porcelain/contracts";
import { useState } from "react";
import { useConnection } from "../../kept.ts";
import { useLanguage } from "../../language.ts";
import { Button, Comparison, Player, Segments, SpotPicture, View, Words } from "../../ui/index.ts";
import { CommentRows } from "../comments/comment-rows.tsx";
import { useProofComments } from "../comments/open-comment.ts";
import { Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";

export function EvidenceView({
  item,
  comments: every,
}: {
  item: Evidence;
  comments: readonly Comment[];
}) {
  const { t } = useLanguage();
  const { topicId, read, write } = useProofComments();
  const { id, title, caption, note, metric } = item;
  const comments = every.filter(
    ({ target }) => target.on === "evidence" && target.evidenceId === id,
  );
  return (
    <View gap="regular">
      <View gap="tight">
        <Words size="large" face="heading" heading>
          {title}
        </Words>
        {caption ? <Words tone="quiet">{caption}</Words> : null}
        {note ? <Words size="small">{note}</Words> : null}
      </View>
      {metric ? <Numbers metric={metric} /> : <Media item={item} comments={comments} />}
      {item.kind === "video" ? null : (
        <Button
          kind="secondary"
          label={t("claim.comment")}
          onPress={() => write({ on: "evidence", evidenceId: id })}
        />
      )}
      <CommentRows topicId={topicId} comments={comments} onOpen={read} />
    </View>
  );
}

function Media({ item, comments }: { item: Evidence; comments: readonly Comment[] }) {
  const { t } = useLanguage();
  const { read, write } = useProofComments();
  const ticket = useMedia(item.topicId);
  const [shown, setShown] = useState<MediaSide>(item.after ? "after" : "before");
  const names = { before: t("evidence.before"), after: t("evidence.after") };
  const pins = comments.flatMap((comment, index) => {
    const { target, id } = comment;
    if (target.on !== "evidence" || !target.point || isSettled(comment)) return [];
    const number = String(index + 1);
    const label = t("comment.spot", { number });
    return [{ id, side: target.side, spot: target.point, number, label }];
  });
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
                <SpotPicture
                  key={shown}
                  src={media.src}
                  label={`${item.title}, ${names[shown]}`}
                  hint={t("comment.spotOn", { side: names[shown] })}
                  pins={pins.filter(({ side }) => side === shown)}
                  onSpot={(point) =>
                    write({ on: "evidence", evidenceId: item.id, side: shown, point })
                  }
                  onPin={read}
                />
              )}
              {item.kind === "video" ? null : (
                <Words size="small" tone="quiet">
                  {t("comment.spotHint")}
                </Words>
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
  const { write } = useProofComments();
  const { play } = usePlace().target;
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
        action: t("claim.comment"),
      }}
      playFrom={play ? { asked: play, seconds: Number.parseFloat(play) } : undefined}
      onAction={(seconds) =>
        write({ on: "evidence", evidenceId: item.id, ...(seconds > 0 ? { seconds } : {}) })
      }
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
