import { Pressable } from "./react-native.tsx";

export function SegmentedControl({
  values = [],
  selectedIndex,
  accessibilityLabel,
  onChange,
}: {
  values?: string[];
  selectedIndex?: number;
  accessibilityLabel?: string;
  onChange?: (event: { nativeEvent: { selectedSegmentIndex: number; value: string } }) => void;
}) {
  return (
    <div role="radiogroup" aria-label={accessibilityLabel}>
      {values.map((value, index) => (
        <Pressable
          key={value}
          accessibilityLabel={value}
          accessibilityState={{ selected: index === selectedIndex }}
          onPress={() => onChange?.({ nativeEvent: { selectedSegmentIndex: index, value } })}
        >
          {value}
        </Pressable>
      ))}
    </div>
  );
}
