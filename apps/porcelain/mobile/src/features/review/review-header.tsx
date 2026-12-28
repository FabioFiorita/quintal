import { orders, shownFiles, supportingChoices } from "@porcelain/client";
import { type ChangeScope, changeScopes } from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { ChoiceMarks, IconPress, Meter, Sheet, TextField, View, Words } from "../../ui/index.ts";
import type { Review } from "../changes/use-review.ts";

const supportingWords = { hidden: "hide", shown: "show" } as const;

export function ReviewHeader({
  review,
  onScope,
}: {
  review: Review;
  onScope: (scope: ChangeScope) => void;
}) {
  const { t } = useLanguage();
  const [filtering, setFiltering] = useState(false);
  const { words, progress, hides, find, search, scope, order, shown, supporting } = review;
  const chosen = [
    ...(scope === "working" ? [t("changes.scope.working")] : []),
    ...(order === "folders" ? [t("changes.organize.folders")] : []),
    ...(shown === "left" ? [t("changes.shown.left")] : []),
  ].join(", ");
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
    <View gap="regular">
      {progress.total > 0 ? (
        <View gap="small" pad="side">
          <View>
            <Words size="large" face="heading" heading live>
              {words.progress}
            </Words>
            <View layout="row" gap="regular">
              {words.files ? (
                <Words size="small" tone="quiet">
                  {words.files}
                </Words>
              ) : null}
              {hides ? (
                <Words size="small" tone="quiet">
                  {words.hidden}
                </Words>
              ) : null}
            </View>
          </View>
          <Meter value={progress.done} most={progress.total} label={words.progress} />
        </View>
      ) : null}
      <View layout="row" gap="tight">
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
      {chosen ? (
        <View pad="side">
          <Words size="small" tone="celadon">
            {chosen}
          </Words>
        </View>
      ) : null}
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
        </View>
      </Sheet>
    </View>
  );
}
