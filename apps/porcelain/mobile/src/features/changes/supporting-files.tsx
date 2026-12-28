import { useLanguage } from "../../language.ts";
import { Button, Glyph, View, Words } from "../../ui/index.ts";
import type { Review } from "./use-review.ts";

export function SupportingFiles({
  review: { supporting, hides, words, toggleSupporting },
}: {
  review: Review;
}) {
  const { t } = useLanguage();
  if (supporting === 0) return null;
  return (
    <View layout="row" gap="regular">
      <Glyph name={hides ? "eyeOff" : "eye"} tone="quiet" />
      <View fill>
        <Words size="small" face="strong" live>
          {words.supporting}
        </Words>
        <Words size="tiny" tone="quiet">
          {t("changes.supporting.about")}
        </Words>
      </View>
      <Button kind="secondary" size="compact" label={words.toggle} onPress={toggleSupporting} />
    </View>
  );
}
