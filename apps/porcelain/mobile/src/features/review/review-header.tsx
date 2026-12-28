import { orders, shownFiles, supportingChoices } from "@porcelain/client";
import { type ChangeScope, changeScopes } from "@porcelain/contracts";
import { useState, type ReactNode } from "react";
import { useLanguage } from "../../language.ts";
import {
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

const supportingWords = { hidden: "hide", shown: "show" } as const;

export function ReviewHeader({
  review,
  lead,
  onScope,
}: {
  review: Review;
  lead: ReactNode;
  onScope: (scope: ChangeScope) => void;
}) {
  const { t } = useLanguage();
  const [filtering, setFiltering] = useState(false);
  const ask = useAskFirst();
  const { hides, find, search, scope, order, shown, supporting } = review;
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
        {lead}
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
          {supporting > 0
            ? choices(
                t("changes.supporting"),
                hides ? "hidden" : "shown",
                supportingChoices,
                (one) => t(`changes.supporting.${supportingWords[one]}`),
                review.support,
              )
            : null}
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

export function Progress({ review: { progress, words, order, shown, scope } }: { review: Review }) {
  const chosen = useChosen({ order, shown, scope });
  if (progress.total === 0 && !chosen) return null;
  return (
    <View gap="small" pad="side">
      <View layout="row" gap="regular">
        <View fill>
          <Words face="strong" heading live>
            {words.progress}
          </Words>
        </View>
        <Words size="tiny" tone="quiet">
          {words.files}
        </Words>
      </View>
      <Meter value={progress.done} most={progress.total} label={words.progress} />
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
