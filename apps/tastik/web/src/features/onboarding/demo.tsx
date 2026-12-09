import { Card, CardContent, CardHeader, CardTitle } from "@quintal/ui/shadcn/card";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import type { Stage } from "@tastik/contracts";
import { useId, useState } from "react";
import { useLanguage } from "../../language.tsx";
import { StageCircle } from "../list/stage-circle.tsx";
import { Stepper } from "../../ui/stepper.tsx";

const row = "flex min-h-14 items-center gap-3 border-b py-1.5 last:border-b-0";

export function OnboardingDemo() {
  const { t, locale } = useLanguage();
  const id = useId();
  const [ticked, setTicked] = useState(false);
  const [count, setCount] = useState(2);
  const [stage, setStage] = useState<Stage>("todo");
  const tick = t("onboarding.demo.tick");
  const counted = t("onboarding.demo.count");
  const card = t("onboarding.demo.card");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{t("onboarding.demo.list")}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul>
          <li className={row}>
            <Checkbox
              id={`${id}-tick`}
              className="size-5"
              checked={ticked}
              onCheckedChange={(checked) => setTicked(checked === true)}
            />
            <label
              htmlFor={`${id}-tick`}
              className={`flex-1 transition-colors ${ticked ? "text-muted-foreground line-through" : ""}`}
            >
              {tick}
            </label>
          </li>
          <li className={row}>
            <span className="size-5 shrink-0" />
            <span className="flex-1">{counted}</span>
            <Stepper
              value={count}
              step={1}
              locale={locale}
              label={counted}
              fewer={t("try.fewer", { name: counted })}
              more={t("try.more", { name: counted })}
              onValueChange={(value) => setCount(Math.min(value, 99))}
            />
          </li>
          <li className={row}>
            <StageCircle name={card} stage={stage} onAdvance={setStage} />
            <span className="grid flex-1">
              <span
                className={`transition-colors ${stage === "done" ? "text-muted-foreground line-through" : ""}`}
              >
                {card}
              </span>
              <span className="text-sm text-muted-foreground">{t(`try.stage.${stage}`)}</span>
            </span>
          </li>
        </ul>
      </CardContent>
    </Card>
  );
}
