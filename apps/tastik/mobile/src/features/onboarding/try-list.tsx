import { ScenePanel } from "@quintal/onboarding/mobile";
import {
  starterListWords,
  starterLists,
  useTriedList,
  useTryList,
  type StarterListName,
} from "@tastik/client";
import type { Stage } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { Checkbox, ListMark, Pill, Row, Rows, Stepper, Text, useLanguage } from "../../ui/index.ts";
import { StageCircle } from "../list/stage-circle.tsx";

export function TryNudge({ checked }: { checked: boolean }) {
  const { t } = useLanguage();
  const tried = useTriedList();
  return checked && !tried ? <Text variant="error">{t("onboarding.demo.nudge")}</Text> : null;
}

export function TryListScene({ name }: { name: StarterListName }) {
  const { t, locale } = useLanguage();
  const { haptics } = useIntegrations();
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
            ? `${t("try.total")} ${number(list.total)}`
            : t("try.progress", { done: list.done, total: list.items.length })}
        </Text>
      </View>
      <Rows>
        {list.items.map((item, index) => {
          const label = words.items[item.item];
          const stage: Stage = item.stage ?? "todo";
          return (
            <Row key={item.item}>
              {kind === "kanban" ? (
                <StageCircle
                  name={label}
                  stage={stage}
                  onAdvance={(next) => {
                    haptics.tap("tick");
                    list.change(index, { stage: next });
                  }}
                />
              ) : (
                <Checkbox
                  checked={item.done}
                  label={label}
                  onChange={(done) => {
                    haptics.tap("tick");
                    list.change(index, { done });
                  }}
                />
              )}
              <View className="flex-1 py-2">
                <Text struck={kind === "kanban" ? stage === "done" : item.done} lines={1}>
                  {label}
                </Text>
                {kind === "kanban" ? <Text variant="quiet">{t(`try.stage.${stage}`)}</Text> : null}
              </View>
              {item.count !== undefined ? (
                <Stepper
                  value={item.count}
                  display={number(item.count)}
                  step={1}
                  min={0}
                  max={99}
                  fewerLabel={t("try.fewer", { name: label })}
                  moreLabel={t("try.more", { name: label })}
                  onChange={(count) => {
                    haptics.tap("step");
                    list.change(index, { count });
                  }}
                />
              ) : null}
              {item.amount !== undefined ? <Pill label={number(item.amount)} /> : null}
            </Row>
          );
        })}
      </Rows>
    </ScenePanel>
  );
}
