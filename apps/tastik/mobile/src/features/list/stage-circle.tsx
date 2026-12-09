import { stageAfter, type Stage } from "@tastik/contracts";
import { StepCircle, useLanguage } from "../../ui/index.ts";

const fills = { todo: "empty", doing: "half", done: "full" } as const;

export function StageCircle({
  name,
  stage,
  onAdvance,
}: {
  name: string;
  stage: Stage;
  onAdvance?: (next: Stage) => void;
}) {
  const { t } = useLanguage();
  const next = stageAfter(stage);
  if (next === undefined || onAdvance === undefined) {
    return <StepCircle fill={fills[stage]} label={t(`try.stage.${stage}`)} />;
  }
  return (
    <StepCircle
      fill={fills[stage]}
      label={t("try.moveTo", {
        name,
        stage: t(`try.stage.${stage}`),
        next: t(`try.stage.${next}`),
      })}
      onPress={() => onAdvance(next)}
    />
  );
}
