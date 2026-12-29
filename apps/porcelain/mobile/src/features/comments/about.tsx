import { evidenceMedia, lineWords, type LinesTarget, useMedia } from "@porcelain/client";
import type { CommentTarget, Evidence, TopicDetail } from "@porcelain/contracts";
import { clock } from "@porcelain/contracts/rules";
import type { ReactNode } from "react";
import { useLanguage } from "../../language.ts";
import {
  Card,
  Glyph,
  Picture,
  QuotedCode,
  SpotPicture,
  StatusMark,
  View,
  Words,
} from "../../ui/index.ts";

export function About({
  target,
  detail,
  changed,
  onShow,
}: {
  target: CommentTarget;
  detail: TopicDetail;
  changed?: ReactNode;
  onShow: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  if (target.on === "lines") return <Lines target={target} changed={changed} onShow={onShow} />;
  if (target.on === "evidence") {
    const item = detail.evidence.find(({ id }) => id === target.evidenceId);
    return item ? <Shown item={item} target={target} onShow={onShow} /> : null;
  }
  if (target.on === "claim") {
    const claim = detail.claims.find(({ id }) => id === target.claimId);
    if (!claim) return null;
    return (
      <Place onShow={onShow} mark={<StatusMark mark={claim.status} size={20} />}>
        <Words size="small" face="strong">
          {claim.title}
        </Words>
      </Place>
    );
  }
  if (target.on === "brief") {
    return (
      <Place onShow={onShow} mark={<Glyph name="book" tone="quiet" />}>
        <Words size="small" tone="quiet" lines={5}>
          {t("comment.about.words", { words: target.quote })}
        </Words>
      </Place>
    );
  }
  const { path, commit } = target;
  return (
    <Place onShow={onShow} mark={<Glyph name={path ? "file" : "branch"} tone="quiet" />}>
      <Words size="small" face={path ? "mono" : "strong"} lines={2} cut="head">
        {path ??
          (commit ? t("comment.about.commit", { sha: commit.slice(0, 9) }) : t("whole.title"))}
      </Words>
    </Place>
  );
}

function Place({
  mark,
  onShow,
  children,
}: {
  mark: ReactNode;
  onShow: (() => void) | undefined;
  children: ReactNode;
}) {
  return (
    <Card look="chosen" row {...(onShow ? { onPress: onShow } : {})}>
      {mark}
      <View fill>{children}</View>
      {onShow ? <Glyph name="next" tone="quiet" /> : null}
    </Card>
  );
}

function Lines({
  target,
  changed,
  onShow,
}: {
  target: LinesTarget;
  changed?: ReactNode;
  onShow: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  return (
    <View gap="small">
      <Place onShow={onShow} mark={<Glyph name="file" tone="quiet" />}>
        <Words size="tiny" face="mono" lines={1} cut="head">
          {target.path}
        </Words>
        <Words size="tiny" tone="quiet">
          {lineWords(t, target)}
        </Words>
      </Place>
      {changed}
      {target.excerpt ? <QuotedCode code={target.excerpt} /> : null}
    </View>
  );
}

function Shown({
  item,
  target,
  onShow,
}: {
  item: Evidence;
  target: Extract<CommentTarget, { on: "evidence" }>;
  onShow: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const { point, seconds } = target;
  const side = target.side ?? (item.after ? "after" : "before");
  const ticket = useMedia(item.topicId).data;
  const src = ticket && evidenceMedia(ticket, item, side)?.src;
  const name = t(side === "before" ? "evidence.before" : "evidence.after");
  const isVideo = item.kind === "video";
  const words = isVideo
    ? seconds === undefined
      ? t("comment.wholeVideo")
      : t("comment.about.moment", { time: clock(seconds) })
    : item.metric
      ? undefined
      : point
        ? t("comment.about.spot", { side: name })
        : t("comment.wholePicture");
  const mark = item.metric ? (
    <Glyph name="timer" tone="quiet" />
  ) : isVideo ? (
    <Glyph name="play" boxed />
  ) : point ? (
    <Glyph name="picture" tone="quiet" />
  ) : (
    <Picture src={src} />
  );
  const place = (
    <Place onShow={onShow} mark={mark}>
      <Words size="small" face="strong" lines={2}>
        {item.title}
      </Words>
      {words ? (
        <Words size="tiny" tone="quiet">
          {words}
        </Words>
      ) : null}
      {seconds !== undefined && onShow ? (
        <Words size="tiny" tone="celadon" face="strong">
          {t("comment.playFrom")}
        </Words>
      ) : null}
    </Place>
  );
  if (!point || !src) return place;
  return (
    <View gap="small">
      {place}
      <SpotPicture
        src={src}
        label={`${item.title}, ${name}`}
        pins={[
          { id: item.id, spot: point, number: "", label: t("comment.about.spot", { side: name }) },
        ]}
      />
    </View>
  );
}
