import { stageAfter, type Stage } from "@tastik/contracts";
import type { Translate } from "@tastik/i18n";
import { StepCircle } from "../../ui/step-circle.tsx";

const fills = { todo: "empty", doing: "half", done: "full" } as const;

export function StageCircle({
  name,
  stage,
  t,
  onAdvance,
}: {
  name: string;
  stage: Stage;
  t: Translate;
  onAdvance: (next: Stage) => void;
}) {
  const next = stageAfter(stage);
  if (next === undefined) return <StepCircle fill={fills[stage]} label={t(`try.stage.${stage}`)} />;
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
