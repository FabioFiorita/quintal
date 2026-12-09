import { ScenePanel } from "@quintal/onboarding/mobile";
import {
  settingUpBeat,
  startingItems,
  starterListWords,
  starterLists,
  type StarterListName,
  type TryItem,
} from "@tastik/client";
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

const fills = { todo: "empty", doing: "half", done: "full" } as const;

function ItemRow({ item }: { item: TryItem }) {
  const { t, locale } = useLanguage();
  const label = starterListWords(t).items[item.item];
  const number = numbers(locale);
  const done = item.stage === undefined ? item.done : item.stage === "done";
  return (
    <Row>
      <StepCircle
        fill={item.stage === undefined ? (done ? "full" : "empty") : fills[item.stage]}
        label={label}
      />
      <View className="flex-1 py-2">
        <Text struck={done} lines={1}>
          {label}
        </Text>
        {item.stage === undefined ? null : (
          <Text variant="quiet">{t(`try.stage.${item.stage}`)}</Text>
        )}
      </View>
      {item.count === undefined ? null : <Pill label={number(item.count)} />}
      {item.amount === undefined ? null : <Pill label={number(item.amount)} />}
    </Row>
  );
}

export function SettingUpScene({ name }: { name: StarterListName }) {
  const { t } = useLanguage();
  const { icon, color } = starterLists[name];
  const items = startingItems(name);
  const shown = useBeats(items.length, settingUpBeat(items.length));
  return (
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
            <View
              key={item.item}
              className="opacity-0"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <ItemRow item={item} />
            </View>
          ),
        )}
      </Rows>
    </ScenePanel>
  );
}
