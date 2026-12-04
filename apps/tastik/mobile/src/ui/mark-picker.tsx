import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { ColorDot, ListMark, type ListMarkColor, type ListMarkIcon } from "./list-mark.tsx";
import { Text } from "@quintal/ui/mobile";

function Swatch({
  label,
  selected,
  onPress,
  children,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      className={`size-12 items-center justify-center rounded-2xl border-2 ${selected ? "border-primary" : "border-transparent active:bg-muted"}`}
    >
      {children}
    </Pressable>
  );
}

function Picker({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-1.5">
      <Text variant="label">{label}</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        className="flex-row flex-wrap"
      >
        {children}
      </View>
    </View>
  );
}

export function IconPicker<Icon extends ListMarkIcon>({
  label,
  options,
  value,
  color,
  optionLabel,
  onChange,
}: {
  label: string;
  options: readonly Icon[];
  value: Icon;
  color: ListMarkColor;
  optionLabel: (icon: Icon) => string;
  onChange: (icon: Icon) => void;
}) {
  return (
    <Picker label={label}>
      {options.map((icon) => (
        <Swatch
          key={icon}
          label={optionLabel(icon)}
          selected={icon === value}
          onPress={() => onChange(icon)}
        >
          <ListMark icon={icon} color={color} size="small" />
        </Swatch>
      ))}
    </Picker>
  );
}

export function ColorPicker<Color extends ListMarkColor>({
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
    <Picker label={label}>
      {options.map((color) => (
        <Swatch
          key={color}
          label={optionLabel(color)}
          selected={color === value}
          onPress={() => onChange(color)}
        >
          <ColorDot color={color} />
        </Swatch>
      ))}
    </Picker>
  );
}
