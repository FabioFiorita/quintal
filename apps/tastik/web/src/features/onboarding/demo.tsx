import { Button } from "@quintal/ui/shadcn/button";
import { Card, CardContent, CardHeader, CardTitle } from "@quintal/ui/shadcn/card";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import { stages, type Stage } from "@tastik/contracts";
import { useId, useState } from "react";
import { useLanguage } from "../../language.tsx";
import { ArrowRightIcon } from "../../ui/icons.ts";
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
  const nextStage = stages[(stages.indexOf(stage) + 1) % stages.length] ?? "todo";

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
            <span className="grid flex-1">
              <span>{card}</span>
              <span className="text-sm text-muted-foreground">{t(`try.stage.${stage}`)}</span>
            </span>
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => setStage(nextStage)}
              aria-label={t("try.moveTo", {
                name: card,
                stage: t(`try.stage.${stage}`),
                next: t(`try.stage.${nextStage}`),
              })}
            >
              <ArrowRightIcon aria-hidden="true" />
              {t(`try.stage.${nextStage}`)}
            </Button>
          </li>
        </ul>
      </CardContent>
    </Card>
  );
}
