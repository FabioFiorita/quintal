import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Icon } from "@quintal/ui/mobile";

function StepButton({
  label,
  disabled,
  onPress,
  children,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      className={`size-10 items-center justify-center rounded-full border border-border bg-input/30 active:bg-muted ${disabled ? "opacity-40" : ""}`}
    >
      {children}
    </Pressable>
  );
}

export function Stepper({
  value,
  display,
  step,
  min,
  max,
  fewerLabel,
  moreLabel,
  onChange,
}: {
  value: number;
  display: string;
  step: number;
  min: number;
  max: number;
  fewerLabel: string;
  moreLabel: string;
  onChange: (value: number) => void;
}) {
  return (
    <View className="flex-row items-center gap-2">
      <StepButton
        label={fewerLabel}
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - step))}
      >
        <Icon name="minus" size={18} />
      </StepButton>
      <Text className="min-w-10 text-center font-sans text-[17px] font-semibold text-foreground tabular-nums">
        {display}
      </Text>
      <StepButton
        label={moreLabel}
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + step))}
      >
        <Icon name="plus" size={18} />
      </StepButton>
    </View>
  );
}
