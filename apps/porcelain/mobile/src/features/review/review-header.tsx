import { orders, shownFiles } from "@porcelain/client";
import { type ChangeScope, changeScopes, type Claim, type TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import {
  Badge,
  Button,
  ChoiceMarks,
  IconPress,
  Meter,
  Sheet,
  TextField,
  useAskFirst,
  View,
  Words,
} from "../../ui/index.ts";
import type { Review } from "../changes/use-review.ts";
import { ClaimsPill } from "../claims/claims-pill.tsx";
import { Unfinished } from "../comments/unfinished.tsx";
import { usePlace } from "../topic/place.ts";

export function ReviewHeader({
  detail,
  review,
  onScope,
}: {
  detail: TopicDetail;
  review: Review;
  onScope: (scope: ChangeScope) => void;
}) {
  const { t } = useLanguage();
  const [filtering, setFiltering] = useState(false);
  const { prove } = usePlace();
  const ask = useAskFirst();
  const { find, search, scope, order, shown } = review;
  const chosen = useChosen(review);
  const choices = <Value extends string>(
    label: string,
    value: Value,
    values: readonly Value[],
    word: (value: Value) => string,
    onChange: (value: Value) => void,
  ) => (
    <View gap="small">
      <Words size="small" face="strong" tone="quiet">
        {label}
      </Words>
      <ChoiceMarks
        label={label}
        value={value}
        options={values.map((one) => ({ value: one, label: word(one) }))}
        onChange={onChange}
      />
    </View>
  );
  return (
    <>
      <View layout="row" gap="small" pad="bar">
        <View fill>
          <TextField
            label={t("files.search")}
            hideLabel
            placeholder={t("files.search")}
            value={find}
            onChange={search}
          />
        </View>
        <IconPress
          glyph="filter"
          label={[t("review.filter"), chosen].filter(Boolean).join(": ")}
          onPress={() => setFiltering(true)}
        />
        {detail.explainers.length > 0 ? (
          <Badge
            glyph="book"
            label={t("briefing.title")}
            onPress={() => prove({ briefing: "open" })}
          />
        ) : null}
      </View>
      <Sheet open={filtering} title={t("review.filter")} onClose={() => setFiltering(false)}>
        <View gap="large">
          {choices(
            t("changes.scope"),
            scope,
            changeScopes,
            (one) => t(`changes.scope.${one}`),
            onScope,
          )}
          {choices(
            t("changes.organize"),
            order,
            orders,
            (one) => t(`changes.organize.${one}`),
            review.organize,
          )}
          {choices(
            t("changes.shown"),
            shown,
            shownFiles,
            (one) => t(`changes.shown.${one}`),
            review.show,
          )}
          {review.marked.length > 0 ? (
            <Button
              kind="secondary"
              label={t("changes.reset")}
              onPress={() =>
                ask(t("changes.reset.title"), t("changes.reset.body"), {
                  label: t("changes.reset"),
                  danger: true,
                  onPress: () => {
                    setFiltering(false);
                    review.reset();
                  },
                })
              }
            />
          ) : null}
        </View>
      </Sheet>
    </>
  );
}

export function Progress({
  review: { progress, words, order, shown, scope },
  claims,
}: {
  review: Review;
  claims: readonly Claim[];
}) {
  const { topicId } = usePlace();
  const chosen = useChosen({ order, shown, scope });
  const hasFiles = progress.total > 0;
  if (!hasFiles && !chosen && claims.length === 0) return null;
  return (
    <View gap="small" pad="side">
      <View layout="ends" gap="small">
        <View>
          {hasFiles ? (
            <>
              <Words face="strong" heading live>
                {words.progress}
              </Words>
              {words.files ? (
                <Words size="tiny" tone="quiet">
                  {words.files}
                </Words>
              ) : null}
            </>
          ) : null}
        </View>
        <View layout="wrap" gap="small">
          <Unfinished topicId={topicId} />
          <ClaimsPill claims={claims} />
        </View>
      </View>
      {hasFiles ? (
        <Meter value={progress.done} most={progress.total} label={words.progress} />
      ) : null}
      {chosen ? (
        <Words size="small" tone="celadon">
          {chosen}
        </Words>
      ) : null}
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
