import { ScenePanel, type SceneProps } from "@quintal/onboarding/mobile";
import {
  firstListName,
  settingUpBeat,
  startingItems,
  starterListWords,
  starterLists,
  type TastikOnboarding,
  type TryItem,
} from "@tastik/client";
import { isDone } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { View } from "react-native";
import {
  Enter,
  ListMark,
  Pill,
  Row,
  Rows,
  StepCircle,
  Tally,
  Text,
  useBeats,
  useLanguage,
} from "../../ui/index.ts";
import { StageCircle } from "../list/stage-circle.tsx";

export function SettingUpScene({ answers }: SceneProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const name = firstListName(answers);
  const { icon, color } = starterLists[name];
  const items = startingItems(name);
  const shown = useBeats(items.length, settingUpBeat(items.length));
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <ScenePanel>
        <View className="min-h-11 flex-row items-center gap-3 px-1">
          <ListMark icon={icon} color={color} size="small" />
          <View className="flex-1">
            <Text variant="label" lines={1}>
              {starterListWords(t).names[name]}
            </Text>
          </View>
          <Tally count={shown} width={48} />
        </View>
        <Rows>
          {items.map((item, index) =>
            index < shown ? (
              <Enter key={item.item} from="start">
                <ItemRow item={item} />
              </Enter>
            ) : (
              <View key={item.item} className="opacity-0">
                <ItemRow item={item} />
              </View>
            ),
          )}
        </Rows>
      </ScenePanel>
    </View>
  );
}

function ItemRow({ item }: { item: TryItem }) {
  const { t, locale } = useLanguage();
  const label = starterListWords(t).items[item.item];
  const number = numbers(locale);
  const done = isDone(item);
  return (
    <Row>
      {item.kind === "kanban" ? (
        <StageCircle name={label} stage={item.stage} />
      ) : (
        <StepCircle fill={done ? "full" : "empty"} label={label} />
      )}
      <View className="flex-1 py-2">
        <Text struck={done} lines={1}>
          {label}
        </Text>
        {item.kind === "kanban" ? (
          <Text variant="quiet">{t(`try.stage.${item.stage}`)}</Text>
        ) : null}
      </View>
      {item.kind === "stepper" ? <Pill label={number(item.count)} /> : null}
      {item.kind === "calculator" ? <Pill label={numbers(locale, "amount")(item.amount)} /> : null}
    </Row>
  );
}
