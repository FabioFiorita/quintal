import { Pressable, View } from "react-native";
import { Icon } from "@quintal/ui/mobile";

export type TickFill = "empty" | "half" | "full";

const slot = "size-11 items-center justify-center";

function TickCircle({ fill }: { fill: TickFill }) {
  if (fill === "half") {
    return (
      <View className="size-7 overflow-hidden rounded-full bg-input/30">
        <View className="absolute inset-y-0 left-0 w-1/2 bg-primary" />
        <View className="absolute inset-0 rounded-full border-2 border-primary" />
      </View>
    );
  }
  return (
    <View
      className={`size-7 items-center justify-center rounded-full border-2 ${fill === "full" ? "border-primary bg-primary" : "border-input bg-input/30"}`}
    >
      {fill === "full" ? <Icon name="check" size={16} tone="onTick" bold /> : null}
    </View>
  );
}

export function Tick({ ticked }: { ticked: boolean }) {
  return (
    <View className={slot}>
      <TickCircle fill={ticked ? "full" : "empty"} />
    </View>
  );
}

export function Checkbox({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      hitSlop={8}
      onPress={() => onChange(!checked)}
      className={slot}
    >
      <TickCircle fill={checked ? "full" : "empty"} />
    </Pressable>
  );
}

export function StepCircle({
  fill,
  label,
  onPress,
}: {
  fill: TickFill;
  label: string;
  onPress?: () => void;
}) {
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} className={slot}>
        <TickCircle fill={fill} />
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      className={slot}
    >
      <TickCircle fill={fill} />
    </Pressable>
  );
}
