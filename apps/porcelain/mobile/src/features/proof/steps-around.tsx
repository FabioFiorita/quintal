import { stepsAround } from "@porcelain/client";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { IconButton, Text } from "../../ui/index.ts";
import { useReview } from "../changes/use-review.ts";
import { useCounts } from "../counts.ts";
import { usePlace } from "../topic/place.ts";

export function StepsAround({ shows }: { shows: "claim" | "evidence" }) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { target, choose } = usePlace();
  const steps = stepsAround(useReview("topic").inOrder, target, shows);
  if (!steps || target.briefing) return null;
  const { at, total, previous, next } = steps;
  const alone = shows === "evidence";
  const go = (id: string | undefined) => choose({ [shows]: id });
  return (
    <View className={`flex-row items-center ${alone ? "px-4 pt-2" : ""}`}>
      <View className={alone ? "flex-1" : ""}>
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
