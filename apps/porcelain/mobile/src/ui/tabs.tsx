import { useWhenReady } from "@quintal/ui/mobile";
import { useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  View,
  type LayoutRectangle,
  type ScrollViewInstance,
} from "react-native";
import { Glyph } from "./glyph.tsx";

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
  const seen = useRef({ x: 0, width: 0, content: 0 });
  const [before, setBefore] = useState(false);
  const [after, setAfter] = useState(false);
  const places = useRef(new Map<string, LayoutRectangle>());
  const look = (change: Partial<typeof seen.current>) => {
    const { x, width, content } = Object.assign(seen.current, change);
    setBefore(x > 1);
    setAfter(x + width < content - 1);
  };
  const show = (animated: boolean) => {
    const place = places.current.get(value);
    const { width } = seen.current;
    if (!place || width === 0) return;
    strip.current?.scrollTo({
      x: Math.max(0, place.x - (width - place.width) / 2),
      animated,
    });
  };
  useWhenReady(value, () => show(true));
  return (
    <View>
      <ScrollView
        ref={strip}
        horizontal
        accessibilityRole="tablist"
        accessibilityLabel={label}
        showsHorizontalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
        onLayout={({ nativeEvent }) => {
          look({ width: nativeEvent.layout.width });
          show(false);
        }}
        onContentSizeChange={(content) => look({ content })}
        onScroll={({ nativeEvent }) => look({ x: nativeEvent.contentOffset.x })}
        scrollEventThrottle={32}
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
      {before ? <More glyph="previous" className="left-0 items-start bg-linear-to-r" /> : null}
      {after ? <More glyph="next" className="right-0 items-end bg-linear-to-l" /> : null}
    </View>
  );
}

function More({ glyph, className }: { glyph: "previous" | "next"; className: string }) {
  return (
    <View
      pointerEvents="none"
      className={`absolute inset-y-0 w-12 justify-center from-background from-45% to-background/0 px-1 pb-2 ${className}`}
    >
      <Glyph name={glyph} size={16} tone="quiet" />
    </View>
  );
}
