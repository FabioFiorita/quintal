import { useRef } from "react";
import { View, type GestureResponderEvent } from "react-native";
import { ScopedVariables } from "uniwind";

const step = 1;

export function Scrubber({
  label,
  value,
  most,
  text,
  onChange,
}: {
  label: string;
  value: number;
  most: number;
  text: string;
  onChange: (value: number) => void;
}) {
  const width = useRef(1);
  const move = ({ nativeEvent }: GestureResponderEvent) =>
    onChange(Math.min(1, Math.max(0, nativeEvent.locationX / width.current)) * most);
  const share = most === 0 ? 0 : Math.min(1, value / most);
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) =>
        onChange(
          Math.min(
            most,
            Math.max(0, value + (nativeEvent.actionName === "increment" ? step : -step)),
          ),
        )
      }
      onLayout={({ nativeEvent }) => {
        width.current = nativeEvent.layout.width;
      }}
      onStartShouldSetResponder={() => most > 0}
      onMoveShouldSetResponder={() => most > 0}
      onResponderTerminationRequest={() => false}
      onResponderGrant={move}
      onResponderMove={move}
      className="h-11 flex-1 justify-center"
    >
      <ScopedVariables variables={{ "--share": `${share * 100}%` }}>
        <View pointerEvents="none" className="h-1.5 justify-center rounded-full bg-groove">
          <View className="h-full w-[var(--share)] rounded-full bg-foreground" />
          <View className="absolute left-[var(--share)] -ml-2 size-4 rounded-full bg-foreground" />
        </View>
      </ScopedVariables>
    </View>
  );
}
