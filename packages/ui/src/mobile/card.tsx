import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

const box = "rounded-2xl border border-border bg-card";
const inside = "gap-1 px-4 py-3.5";

export function Card({
  children,
  onPress,
  label,
  foot,
}: {
  children: ReactNode;
  onPress?: () => void;
  label?: string;
  foot?: ReactNode;
}) {
  if (!onPress) return <View className={`${box} ${inside}`}>{children}</View>;
  const face = (className: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`${className} ${inside} active:bg-muted`}
    >
      {children}
    </Pressable>
  );
  if (!foot) return face(box);
  return (
    <View className={box}>
      {face("rounded-2xl")}
      <View className="flex-row flex-wrap items-center gap-2 px-4 pb-3.5">{foot}</View>
    </View>
  );
}
