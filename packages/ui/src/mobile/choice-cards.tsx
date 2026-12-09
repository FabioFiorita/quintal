import { Fragment, type ReactNode } from "react";
import { Pressable, Text as NativeText, View } from "react-native";
import { Icon } from "./icon.tsx";
import { Enter } from "./motion.tsx";
import { Text } from "./text.tsx";

export interface ChoiceCard<Value extends string = string> {
  value: Value;
  label: string;
  detail?: string;
  reply?: string;
}

function Card<Value extends string>({
  option,
  picked,
  many,
  mark,
  onPress,
}: {
  option: ChoiceCard<Value>;
  picked: boolean;
  many: boolean;
  mark: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={many ? "checkbox" : "radio"}
      accessibilityLabel={
        picked && option.reply ? `${option.label}, ${option.reply}` : option.label
      }
      accessibilityHint={option.detail}
      accessibilityState={many ? { checked: picked } : { selected: picked }}
      onPress={onPress}
      className={`gap-3 rounded-2xl border-2 px-4 py-4 ${picked ? "border-selected bg-selected/10" : "border-border bg-card active:bg-muted"}`}
    >
      <View className="flex-row items-center gap-4">
        {mark}
        <View className="min-w-0 flex-1 gap-0.5">
          <NativeText className="font-sans text-[17px] leading-[22px] font-semibold text-foreground">
            {option.label}
          </NativeText>
          {option.detail ? (
            <NativeText className="font-sans text-[15px] leading-[20px] text-muted-foreground">
              {option.detail}
            </NativeText>
          ) : null}
        </View>
        <View
          className={`size-6 items-center justify-center border-2 ${many ? "rounded-md" : "rounded-full"} ${picked ? "border-selected bg-selected" : "border-input"}`}
        >
          {picked ? <Icon name="check" size={14} bold tone="onSelected" /> : null}
        </View>
      </View>
      {picked && option.reply ? (
        <Enter from="above" duration={320}>
          <View className="flex-row items-center gap-2.5 rounded-xl bg-card px-3 py-2.5">
            <Icon name="check" size={16} bold tone="brand" />
            <View className="min-w-0 flex-1">
              <Text variant="label">{option.reply}</Text>
            </View>
          </View>
        </Enter>
      ) : null}
    </Pressable>
  );
}

export function ChoiceCards<Value extends string>({
  label,
  options,
  picked,
  many = false,
  mark,
  under,
  onChange,
}: {
  label: string;
  options: readonly ChoiceCard<Value>[];
  picked: readonly Value[];
  many?: boolean;
  mark?: (option: Value, picked: boolean) => ReactNode;
  under?: (option: Value) => ReactNode;
  onChange: (picked: readonly Value[]) => void;
}) {
  return (
    <View
      accessibilityRole={many ? undefined : "radiogroup"}
      accessibilityLabel={label}
      className="gap-3"
    >
      {options.map((option) => {
        const chosen = picked.includes(option.value);
        return (
          <Fragment key={option.value}>
            <Card
              option={option}
              picked={chosen}
              many={many}
              mark={mark?.(option.value, chosen)}
              onPress={() =>
                onChange(
                  !many
                    ? [option.value]
                    : chosen
                      ? picked.filter((value) => value !== option.value)
                      : [...picked, option.value],
                )
              }
            />
            {chosen ? under?.(option.value) : null}
          </Fragment>
        );
      })}
    </View>
  );
}
