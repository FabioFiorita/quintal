import { useWhenReady } from "@quintal/ui/mobile";
import { useRef } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  type LayoutRectangle,
  type ScrollViewInstance,
} from "react-native";

export function Tabs<Value extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: Value;
  options: readonly { readonly value: Value; readonly label: string }[];
  onChange: (value: Value) => void;
}) {
  const strip = useRef<ScrollViewInstance>(null);
  const width = useRef(0);
  const places = useRef(new Map<string, LayoutRectangle>());
  const show = (animated: boolean) => {
    const place = places.current.get(value);
    if (!place || width.current === 0) return;
    strip.current?.scrollTo({
      x: Math.max(0, place.x - (width.current - place.width) / 2),
      animated,
    });
  };
  useWhenReady(value, () => show(true));
  return (
    <ScrollView
      ref={strip}
      horizontal
      accessibilityRole="tablist"
      accessibilityLabel={label}
      showsHorizontalScrollIndicator={false}
      contentInsetAdjustmentBehavior="automatic"
      onLayout={({ nativeEvent }) => {
        width.current = nativeEvent.layout.width;
        show(false);
      }}
      className="grow-0"
      contentContainerClassName="min-w-full gap-1 px-3 pb-2"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            onLayout={({ nativeEvent }) => {
              places.current.set(option.value, nativeEvent.layout);
              if (selected) show(false);
            }}
            onPress={() => onChange(option.value)}
            className={`min-h-10 grow items-center justify-center rounded-[10px] px-3 ${selected ? "bg-raised shadow-sm" : "active:bg-pick"}`}
          >
            <Text
              numberOfLines={1}
              className={`font-sans text-[14px] font-semibold ${selected ? "text-foreground" : "text-muted-foreground"}`}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
