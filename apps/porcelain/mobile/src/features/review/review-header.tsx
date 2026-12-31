import { orders, shownFiles } from "@porcelain/client";
import { type ChangeScope, changeScopes, type Claim, type TopicDetail } from "@porcelain/contracts";
import { View } from "react-native";
import {
  HeaderActions,
  Meter,
  Pill,
  StatusText,
  Text,
  TextField,
  useAskFirst,
  useLanguage,
} from "../../ui/index.ts";
import { useArchiving } from "../archive.ts";
import type { Review } from "../changes/use-review.ts";
import { ClaimsPill } from "../claims/claims-pill.tsx";
import { Unfinished } from "../comments/unfinished.tsx";
import { usePlace } from "../topic/place.ts";

export function ReviewActions({
  detail: { topic },
  review,
  onScope,
}: {
  detail: TopicDetail;
  review: Review;
  onScope: (scope: ChangeScope) => void;
}) {
  const { t } = useLanguage();
  const ask = useAskFirst();
  const { archived, failed, does, change } = useArchiving(topic);
  const section = <Value extends string>(
    key: string,
    title: string,
    value: Value,
    values: readonly Value[],
    word: (value: Value) => string,
    onChange: (value: Value) => void,
  ) => ({
    key,
    title,
    options: values.map((one) => ({
      label: word(one),
      selected: one === value,
      onPress: () => onChange(one),
    })),
  });
  const reset = () =>
    ask(t("changes.reset.title"), t("changes.reset.body"), {
      label: t("changes.reset"),
      danger: true,
      onPress: review.reset,
    });
  const chosen = useChosen(review);
  return (
    <HeaderActions
      actions={[
        ...(review.isAway
          ? []
          : [
              {
                icon: "filter" as const,
                label: [t("review.filter"), chosen].filter(Boolean).join(": "),
                about: t("review.filter"),
                menu: [
                  section(
                    "scope",
                    t("changes.scope"),
                    review.scope,
                    changeScopes,
                    (one) => t(`changes.scope.${one}`),
                    onScope,
                  ),
                  section(
                    "order",
                    t("changes.organize"),
                    review.order,
                    orders,
                    (one) => t(`changes.organize.${one}`),
                    review.organize,
                  ),
                  section(
                    "shown",
                    t("changes.shown"),
                    review.shown,
                    shownFiles,
                    (one) => t(`changes.shown.${one}`),
                    review.show,
                  ),
                  {
                    key: "reset",
                    options:
                      review.marked.length > 0
                        ? [{ label: t("changes.reset"), danger: true, onPress: reset }]
                        : [],
                  },
                ],
              },
            ]),
        ...(archived
          ? []
          : [
              {
                icon: failed ? ("alert" as const) : ("archive" as const),
                label: failed ? `${t("app.retry")}: ${does}` : does,
                onPress: change,
              },
            ]),
      ]}
    />
  );
}

export function FindFile({ detail, review }: { detail: TopicDetail; review: Review }) {
  const { t } = useLanguage();
  const { prove } = usePlace();
  return (
    <View className="flex-row items-center gap-3">
      {review.isAway ? null : (
        <View className="flex-1">
          <TextField
            label={t("files.search")}
            hideLabel
            placeholder={t("files.search")}
            value={review.find}
            onChange={review.search}
          />
        </View>
      )}
      {detail.explainers.length > 0 ? (
        <Pill icon="book" label={t("briefing.title")} onPress={() => prove({ briefing: "open" })} />
      ) : null}
    </View>
  );
}

export function Progress({ review, claims }: { review: Review; claims: readonly Claim[] }) {
  const { topicId } = usePlace();
  const { progress, words } = review;
  const chosen = useChosen(review);
  const hasFiles = progress.total > 0;
  if (!hasFiles && !chosen && claims.length === 0) return null;
  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        {hasFiles ? (
          <View>
            <Text variant="heading" live>
              {words.progress}
            </Text>
            {words.files ? <Text variant="quiet">{words.files}</Text> : null}
          </View>
        ) : null}
        <View className="flex-row flex-wrap items-center gap-2">
          <Unfinished topicId={topicId} />
          <ClaimsPill claims={claims} />
        </View>
      </View>
      {hasFiles ? (
        <Meter value={progress.done} most={progress.total} label={words.progress} />
      ) : null}
      {chosen ? <StatusText tone="celadon">{chosen}</StatusText> : null}
    </View>
  );
}

function useChosen({ order, shown, scope }: Pick<Review, "order" | "shown" | "scope">) {
  const { t } = useLanguage();
  return [
    ...(scope === "working" ? [t("changes.scope.working")] : []),
    ...(order === "folders" ? [t("changes.organize.folders")] : []),
    ...(shown === "left" ? [t("changes.shown.left")] : []),
  ].join(", ");
}
