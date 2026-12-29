import { SegmentedControl } from "@expo/ui/community/segmented-control";
import { useUniwind } from "uniwind";
import type { PickProps } from "./choice.types.ts";
import { useThemeColors } from "./theme-colors.ts";

const behindWords = "40";

export function Segments<Value extends string>({
  label,
  options,
  value,
  onChange,
}: PickProps<Value>) {
  const { theme } = useUniwind();
  const [selected] = useThemeColors(["--color-selected"]);
  return (
    <SegmentedControl
      accessibilityLabel={label}
      values={options.map((option) => option.label)}
      selectedIndex={options.findIndex((option) => option.value === value)}
      tintColor={selected && `${selected}${behindWords}`}
      appearance={theme === "dark" ? "dark" : "light"}
      onChange={({ nativeEvent }) => {
        const chosen = options[nativeEvent.selectedSegmentIndex];
        if (chosen && chosen.value !== value) onChange(chosen.value);
      }}
    />
  );
}
