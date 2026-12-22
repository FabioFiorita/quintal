import { useRef, type ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  View,
  type LayoutRectangle,
  type ScrollViewInstance,
} from "react-native";
import { useWhenReady } from "../ui/hooks/use-when-ready.ts";

const rowPadding = 16;

interface Option<Value extends string> {
  value: Value;
  label: string;
  mark?: { label: string; picture: ReactNode };
}

function Chip({
  label,
  mark,
  role,
  selected,
  fill,
  onPress,
  onPlaced,
}: {
  label: string;
  mark?: Option<string>["mark"];
  role: "radio" | "checkbox";
  selected: boolean;
  fill: boolean;
  onPress: () => void;
  onPlaced?: (place: LayoutRectangle) => void;
}) {
  return (
    <Pressable
      onLayout={onPlaced && (({ nativeEvent }) => onPlaced(nativeEvent.layout))}
      accessibilityRole={role}
      accessibilityLabel={mark ? `${label}, ${mark.label}` : label}
      accessibilityState={role === "radio" ? { selected } : { checked: selected }}
      onPress={onPress}
      className={`min-h-10 flex-row items-center justify-center gap-2 rounded-4xl border ${fill ? "flex-1 px-1" : "px-4"} ${selected ? "border-primary bg-primary" : "border-border bg-input/30 active:bg-muted"}`}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        className={`font-sans text-[15px] font-semibold ${selected ? "text-primary-foreground" : "text-foreground"}`}
      >
        {label}
      </Text>
      {mark?.picture}
    </Pressable>
  );
}

function useSelectedInView(selected: string) {
  const row = useRef<ScrollViewInstance>(null);
  const width = useRef(0);
  const places = useRef(new Map<string, LayoutRectangle>());
  const show = (animated: boolean) => {
    const place = places.current.get(selected);
    if (!place || width.current === 0) return;
    const centered = rowPadding + place.x - (width.current - place.width) / 2;
    row.current?.scrollTo({ x: Math.max(0, centered), animated });
  };
  useWhenReady(selected, () => show(true));
  return {
    row,
    onRowPlaced: (place: LayoutRectangle) => {
      width.current = place.width;
      show(false);
    },
    onOptionPlaced: (option: string, place: LayoutRectangle) => {
      places.current.set(option, place);
      if (option === selected) show(false);
    },
  };
}

export function Choice<Value extends string>({
  label,
  options,
  value,
  onChange,
  fill = false,
  scroll = false,
}: {
  label: string;
  options: readonly Option<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  fill?: boolean;
  scroll?: boolean;
}) {
  const { row, onRowPlaced, onOptionPlaced } = useSelectedInView(value);
  const group = (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className={`flex-row gap-2 ${fill || scroll ? "" : "flex-wrap"}`}
    >
      {options.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          mark={option.mark}
          role="radio"
          selected={option.value === value}
          fill={fill}
          onPress={() => onChange(option.value)}
          onPlaced={scroll ? (place) => onOptionPlaced(option.value, place) : undefined}
        />
      ))}
    </View>
  );
  if (!scroll) return group;
  return (
    <ScrollView
      ref={row}
      onLayout={({ nativeEvent }) => onRowPlaced(nativeEvent.layout)}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentInsetAdjustmentBehavior="automatic"
      className="-mx-4"
      contentContainerClassName="px-4"
    >
      {group}
    </ScrollView>
  );
}

export function MultiChoice<Value extends string>({
  label,
  options,
  value,
  onChange,
  fill = false,
}: {
  label: string;
  options: readonly Option<Value>[];
  value: readonly Value[];
  onChange: (value: Value[]) => void;
  fill?: boolean;
}) {
  return (
    <View accessibilityLabel={label} className={`flex-row gap-2 ${fill ? "" : "flex-wrap"}`}>
      {options.map((option) => {
        const selected = value.includes(option.value);
        return (
          <Chip
            key={option.value}
            label={option.label}
            role="checkbox"
            selected={selected}
            fill={fill}
            onPress={() =>
              onChange(
                selected
                  ? value.filter((entry) => entry !== option.value)
                  : [...value, option.value],
              )
            }
          />
        );
      })}
    </View>
  );
}
