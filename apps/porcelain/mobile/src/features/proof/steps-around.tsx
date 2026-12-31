import { stepsAround } from "@porcelain/client";
import { View } from "react-native";
import { IconButton, Text, useLanguage } from "../../ui/index.ts";
import { useReview } from "../changes/use-review.ts";
import { useCounts } from "../counts.ts";
import { usePlace } from "../topic/place.ts";

export function StepsAround() {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { target, choose } = usePlace();
  const steps = stepsAround(useReview("topic").inOrder, target.evidence);
  if (!steps || target.briefing) return null;
  const { at, total, previous, next } = steps;
  const go = (id: string | undefined) => choose({ evidence: id });
  return (
    <View className="flex-row items-center px-4 pt-2">
      <View className="flex-1">
        <Text variant="quiet">{t("proof.step", { at: format(at), total: format(total) })}</Text>
      </View>
      <IconButton
        icon="previous"
        label={t("proof.previous")}
        disabled={!previous}
        onPress={() => go(previous)}
      />
      <IconButton icon="next" label={t("proof.next")} disabled={!next} onPress={() => go(next)} />
    </View>
  );
}
