import { wholeChange } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { View, Words } from "../../ui/index.ts";
import { GroupMarks } from "./group-marks.tsx";
import type { Review } from "./use-review.ts";

export function WholeChange({ detail, review }: { detail: TopicDetail; review: Review }) {
  const { t } = useLanguage();
  const whole = wholeChange(detail, review.attachedTo(undefined));
  if (!whole) return null;
  return (
    <View ground="sunk" pad="all" gap="small">
      <Words face="strong" heading>
        {t("whole.title")}
      </Words>
      {whole.summary ? (
        <Words size="small" tone="quiet">
          {whole.summary}
        </Words>
      ) : null}
      <GroupMarks attached={whole.attached} />
    </View>
  );
}
