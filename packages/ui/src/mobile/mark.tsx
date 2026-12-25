import type { ComponentType } from "react";
import { View } from "react-native";
import { SwatchPicker } from "./swatch-picker.tsx";

export const markFills = {
  stone: "bg-mark-stone",
  red: "bg-mark-red",
  orange: "bg-mark-orange",
  amber: "bg-mark-amber",
  green: "bg-mark-green",
  teal: "bg-mark-teal",
  sky: "bg-mark-sky",
  blue: "bg-mark-blue",
  violet: "bg-mark-violet",
  pink: "bg-mark-pink",
} as const;

export type MarkColor = keyof typeof markFills;

const tints: Record<MarkColor, { chip: string; glyph: string }> = {
  stone: { chip: "bg-mark-stone/15", glyph: "accent-mark-stone" },
  red: { chip: "bg-mark-red/15", glyph: "accent-mark-red" },
  orange: { chip: "bg-mark-orange/15", glyph: "accent-mark-orange" },
  amber: { chip: "bg-mark-amber/15", glyph: "accent-mark-amber" },
  green: { chip: "bg-mark-green/15", glyph: "accent-mark-green" },
  teal: { chip: "bg-mark-teal/15", glyph: "accent-mark-teal" },
  sky: { chip: "bg-mark-sky/15", glyph: "accent-mark-sky" },
  blue: { chip: "bg-mark-blue/15", glyph: "accent-mark-blue" },
  violet: { chip: "bg-mark-violet/15", glyph: "accent-mark-violet" },
  pink: { chip: "bg-mark-pink/15", glyph: "accent-mark-pink" },
};

const sizes = {
  small: { chip: "size-9", glyph: 18 },
  medium: { chip: "size-10", glyph: 20 },
  large: { chip: "size-11", glyph: 22 },
} as const;

export function Mark({
  glyph: Glyph,
  color,
  size,
}: {
  glyph: ComponentType<{ size: number; strokeWidth: number; colorClassName: string }>;
  color: MarkColor;
  size: keyof typeof sizes;
}) {
  const { chip, glyph } = sizes[size];
  return (
    <View className={`${chip} items-center justify-center rounded-xl ${tints[color].chip}`}>
      <Glyph size={glyph} strokeWidth={2} colorClassName={tints[color].glyph} />
    </View>
  );
}

export function ColorPicker<Color extends MarkColor>({
  label,
  options,
  value,
  optionLabel,
  onChange,
}: {
  label: string;
  options: readonly Color[];
  value: Color;
  optionLabel: (color: Color) => string;
  onChange: (color: Color) => void;
}) {
  return (
    <SwatchPicker
      label={label}
      options={options}
      value={value}
      optionLabel={optionLabel}
      onChange={onChange}
    >
      {(color) => <View className={`size-7 rounded-full ${markFills[color]}`} />}
    </SwatchPicker>
  );
}
