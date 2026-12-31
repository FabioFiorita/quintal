import {
  evidenceMedia,
  groupWords,
  lineWords,
  type LinesTarget,
  useMedia,
} from "@porcelain/client";
import type { CommentTarget, Evidence, TopicDetail } from "@porcelain/contracts";
import { clock } from "@porcelain/contracts/rules";
import type { ReactNode } from "react";
import { View } from "react-native";
import {
  Card,
  Icon,
  Picture,
  QuotedCode,
  SpotPicture,
  StatusMark,
  StatusText,
  Text,
  useLanguage,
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
  if (target.on === "lines")
    return <AboutLines target={target} changed={changed} onShow={onShow} />;
  if (target.on === "evidence") {
    const item = detail.evidence.find(({ id }) => id === target.evidenceId);
    return item ? <Shown item={item} target={target} onShow={onShow} /> : null;
  }
  if (target.on === "claim") {
    const claim = detail.claims.find(({ id }) => id === target.claimId);
    if (!claim) return null;
    return (
      <Place onShow={onShow} mark={<StatusMark mark={claim.status} size={20} />}>
        <Text variant="label">{claim.title}</Text>
      </Place>
    );
  }
  if (target.on === "brief") {
    return (
      <Place onShow={onShow} mark={<Icon name="book" tone="quiet" />}>
        <Text variant="quiet" lines={5}>
          {t("comment.about.words", { words: target.quote })}
        </Text>
      </Place>
    );
  }
  const group = groupWords(t, target);
  if (group) {
    return (
      <Place onShow={onShow} mark={<Icon name="branch" tone="quiet" />}>
        <Text lines={3}>{group}</Text>
      </Place>
    );
  }
  const { path, commit } = target;
  return (
    <Place onShow={onShow} mark={<Icon name={path ? "file" : "branch"} tone="quiet" />}>
      <Text lines={2} cut="head">
        {path ??
          (commit ? t("comment.about.commit", { sha: commit.slice(0, 9) }) : t("whole.title"))}
      </Text>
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
    <Card {...(onShow ? { onPress: onShow } : {})}>
      <View className="flex-row items-center gap-3">
        {mark}
        <View className="flex-1">{children}</View>
        {onShow ? <Icon name="next" tone="quiet" /> : null}
      </View>
    </Card>
  );
}

export function AboutLines({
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
    <View className="gap-2">
      <Place onShow={onShow} mark={<Icon name="file" tone="quiet" />}>
        <Text variant="code" lines={1} cut="head">
          {target.path}
        </Text>
        <Text variant="quiet">{lineWords(t, target)}</Text>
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
    <Icon name="timer" tone="quiet" />
  ) : isVideo ? (
    <View className="size-14 items-center justify-center rounded-lg border border-border bg-muted">
      <Icon name="play" tone="quiet" />
    </View>
  ) : point ? (
    <Icon name="image" tone="quiet" />
  ) : (
    <Picture src={src} />
  );
  const place = (
    <Place onShow={onShow} mark={mark}>
      <Text variant="label" lines={2}>
        {item.title}
      </Text>
      {words ? <Text variant="quiet">{words}</Text> : null}
      {seconds !== undefined && onShow ? (
        <StatusText tone="celadon">{t("comment.playFrom")}</StatusText>
      ) : null}
    </Place>
  );
  if (!point || !src) return place;
  return (
    <View className="gap-2">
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
