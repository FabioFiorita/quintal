import type { Stage } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useState } from "react";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { Checkbox, Pill, Row, Rows, Stepper, Text, useLanguage } from "../../ui/index.ts";
import { nextStage as stageAfter } from "../list/rows.tsx";

export function OnboardingDemo() {
  const { t, locale } = useLanguage();
  const { haptics } = useIntegrations();
  const [ticked, setTicked] = useState(false);
  const [count, setCount] = useState(2);
  const [stage, setStage] = useState<Stage>("todo");
  const tick = t("onboarding.demo.tick");
  const counted = t("onboarding.demo.count");
  const card = t("onboarding.demo.card");
  const nextStage = stageAfter(stage);

  return (
    <View className="gap-2">
      <Text variant="label">{t("onboarding.demo.list")}</Text>
      <Rows>
        <Row>
          <Checkbox
            checked={ticked}
            label={tick}
            onChange={(done) => {
              haptics.tap("tick");
              setTicked(done);
            }}
          />
          <View className="flex-1 py-2">
            <Text struck={ticked}>{tick}</Text>
          </View>
        </Row>
        <Row>
          <View className="flex-1 py-2 pl-1">
            <Text>{counted}</Text>
          </View>
          <Stepper
            value={count}
            display={numbers(locale)(count)}
            step={1}
            min={0}
            max={99}
            fewerLabel={t("try.fewer", { name: counted })}
            moreLabel={t("try.more", { name: counted })}
            onChange={(value) => {
              haptics.tap("step");
              setCount(value);
            }}
          />
        </Row>
        <Row>
          <View className="flex-1 py-2 pl-1">
            <Text>{card}</Text>
            <Text variant="quiet">{t(`try.stage.${stage}`)}</Text>
          </View>
          <Pill
            label={t("try.moveNext", { next: t(`try.stage.${nextStage}`) })}
            accessibilityLabel={t("try.moveTo", {
              name: card,
              stage: t(`try.stage.${stage}`),
              next: t(`try.stage.${nextStage}`),
            })}
            onPress={() => setStage(nextStage)}
          />
        </Row>
      </Rows>
    </View>
  );
}
