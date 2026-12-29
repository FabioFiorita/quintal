import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

const looks = {
  raised: { box: "rounded-2xl border border-border bg-paper", pressed: "active:bg-raised" },
  bare: { box: "", pressed: "active:opacity-70" },
  plain: { box: "rounded-xl border border-transparent", pressed: "active:bg-pick" },
  chosen: { box: "rounded-xl border border-border bg-raised", pressed: "" },
} as const;

export function Card({
  look = "raised",
  row = false,
  label,
  open,
  selected,
  onPress,
  foot,
  children,
}: {
  look?: keyof typeof looks;
  row?: boolean;
  label?: string;
  open?: boolean;
  selected?: boolean;
  onPress?: () => void;
  foot?: ReactNode;
  children: ReactNode;
}) {
  const near = `px-3 py-3 ${row ? "gap-3" : "gap-1"}`;
  const room = { raised: "gap-3 px-4 py-4", bare: "", plain: near, chosen: near }[look];
  const inside = `${room} ${row ? "flex-row items-center" : ""}`;
  const { box, pressed } = looks[look];
  if (!onPress) return <View className={`${box} ${inside}`}>{children}</View>;
  const face = (className: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: open, selected }}
      onPress={onPress}
      className={`${pressed} ${inside} ${className}`}
    >
      {children}
    </Pressable>
  );
  if (!foot) return face(box);
  return (
    <View className={box}>
      {face("rounded-2xl")}
      <View
        className={`flex-row flex-wrap items-center gap-2 ${look === "raised" ? "px-4 pb-4" : "px-3 pb-3"}`}
      >
        {foot}
      </View>
    </View>
  );
}
