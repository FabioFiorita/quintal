import { ScenePanel, type DemoProps, type SceneProps } from "@quintal/onboarding/mobile";
import {
  firstListName,
  starterListWords,
  starterLists,
  useFirstRunStepDone,
  useTryList,
  type TastikOnboarding,
} from "@tastik/client";
import { isDone, limits } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { Checkbox, ListMark, Pill, Row, Rows, Stepper, Text, useLanguage } from "../../ui/index.ts";
import { StageCircle } from "../list/stage-circle.tsx";

export function TryNudge({ checked, answers }: DemoProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const stepDone = useFirstRunStepDone();
  return checked && !stepDone("demo", answers) ? (
    <Text variant="error">{t("onboarding.demo.nudge")}</Text>
  ) : null;
}

export function TryListScene({ answers }: SceneProps<TastikOnboarding>) {
  const { t, locale } = useLanguage();
  const { haptics } = useIntegrations();
  const name = firstListName(answers);
  const list = useTryList(name);
  const words = starterListWords(t);
  const number = numbers(locale);
  const { kind, icon, color } = starterLists[name];

  return (
    <ScenePanel>
      <View className="flex-row items-center gap-3 px-1">
        <ListMark icon={icon} color={color} size="small" />
        <Text variant="label" lines={1}>
          {words.names[name]}
        </Text>
        <View className="flex-1" />
        <Text variant="quiet">
          {kind === "calculator"
            ? `${t("try.total")} ${numbers(locale, "amount")(list.total)}`
            : t("try.progress", { done: list.done, total: list.items.length })}
        </Text>
      </View>
      <Rows>
        {list.items.map((item, index) => {
          const label = words.items[item.item];
          return (
            <Row key={item.item}>
              {item.kind === "kanban" ? (
                <StageCircle
                  name={label}
                  stage={item.stage}
                  onAdvance={(next) => {
                    haptics.tap("tick");
                    list.move(index, next);
                  }}
                />
              ) : (
                <Checkbox
                  checked={item.done}
                  label={label}
                  onChange={(done) => {
                    haptics.tap("tick");
                    list.tick(index, done);
                  }}
                />
              )}
              <View className="flex-1 py-2">
                <Text struck={isDone(item)} lines={1}>
                  {label}
                </Text>
                {item.kind === "kanban" ? (
                  <Text variant="quiet">{t(`try.stage.${item.stage}`)}</Text>
                ) : null}
              </View>
              {item.kind === "stepper" ? (
                <Stepper
                  value={item.count}
                  display={number(item.count)}
                  step={1}
                  min={0}
                  max={limits.count}
                  fewerLabel={t("try.fewer", { name: label })}
                  moreLabel={t("try.more", { name: label })}
                  onChange={(count) => {
                    haptics.tap("step");
                    list.count(index, count);
                  }}
                />
              ) : null}
              {item.kind === "calculator" ? (
                <Pill label={numbers(locale, "amount")(item.amount)} />
              ) : null}
            </Row>
          );
        })}
      </Rows>
    </ScenePanel>
  );
}
