import { stageAfter } from "@tastik/client";
import type { Stage } from "@tastik/contracts";
import { useLanguage } from "../../language.tsx";
import { CheckIcon } from "../../ui/icons.ts";

const circle = "relative flex size-5 shrink-0 items-center justify-center rounded-full border";
const fills = {
  todo: "border-input dark:bg-input/30",
  doing: "border-primary dark:bg-input/30",
  done: "border-primary bg-primary text-primary-foreground",
} as const;

function Fill({ stage }: { stage: Stage }) {
  if (stage === "doing") {
    return (
      <span className="absolute inset-0 overflow-hidden rounded-full">
        <span className="absolute inset-y-0 left-0 w-1/2 bg-primary" />
      </span>
    );
  }
  if (stage === "done") return <CheckIcon className="size-3.5" />;
  return null;
}

export function StageCircle({
  name,
  stage,
  onAdvance,
}: {
  name: string;
  stage: Stage;
  onAdvance: (next: Stage) => void;
}) {
  const { t } = useLanguage();
  const next = stageAfter(stage);
  if (next === undefined) {
    return (
      <span role="img" aria-label={t(`try.stage.${stage}`)} className={`${circle} ${fills[stage]}`}>
        <Fill stage={stage} />
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onAdvance(next)}
      aria-label={t("try.moveTo", {
        name,
        stage: t(`try.stage.${stage}`),
        next: t(`try.stage.${next}`),
      })}
      className={`${circle} ${fills[stage]} outline-none after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50`}
    >
      <Fill stage={stage} />
    </button>
  );
}
