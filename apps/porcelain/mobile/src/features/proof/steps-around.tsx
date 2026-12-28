import { stepsAround } from "@porcelain/client";
import { useLanguage } from "../../language.ts";
import { IconPress, View, Words } from "../../ui/index.ts";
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
  const go = (id: string | undefined) => choose({ [shows]: id });
  return (
    <View layout="row" pad={shows === "evidence" ? "side" : "none"}>
      <View fill={shows === "evidence"}>
        <Words size="small" tone="quiet" even>
          {t("proof.step", { at: format(at), total: format(total) })}
        </Words>
      </View>
      <IconPress
        glyph="previous"
        label={t("proof.previous")}
        disabled={!previous}
        onPress={() => go(previous)}
      />
      <IconPress glyph="next" label={t("proof.next")} disabled={!next} onPress={() => go(next)} />
    </View>
  );
}
