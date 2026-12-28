import { Pressable, Text, View } from "react-native";
import { Glyph } from "./glyph.tsx";
import { Words } from "./words.tsx";

export function Count({ number }: { number: string }) {
  return (
    <View className="min-w-5.5 items-center rounded-full bg-amber px-1.5">
      <Text className="font-sans text-[12px] leading-[20px] font-semibold text-paper tabular-nums">
        {number}
      </Text>
    </View>
  );
}

export function Switcher({
  label,
  name,
  number,
  waiting,
  onPress,
}: {
  label: string;
  name: string;
  number: string;
  waiting: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-12 shrink-0 flex-row items-center gap-1.5 rounded-xl bg-pick pr-2.5 pl-3.5 active:bg-edge"
    >
      <Words size="small" face="strong">
        {name}
      </Words>
      {number ? (
        <Words size="small" tone="quiet" even>
          {number}
        </Words>
      ) : null}
      {waiting ? <Count number={waiting} /> : null}
      <Glyph name="down" size={16} tone="quiet" />
    </Pressable>
  );
}
