import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

export const Tiles = ({ children }: { children: ReactNode }) => (
  <View className="flex-row flex-wrap gap-2">{children}</View>
);

export const Tile = ({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    className="min-w-40 flex-1 basis-40 justify-between gap-2 rounded-2xl border border-border bg-card px-3.5 py-3 active:bg-muted"
  >
    {children}
  </Pressable>
);
