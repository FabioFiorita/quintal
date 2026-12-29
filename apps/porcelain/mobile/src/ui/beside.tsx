import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { SideDrawer, useRoomyScreen } from "@quintal/ui/mobile";

const threeColumns = 1100;

export const useSideFits = () => useRoomyScreen(threeColumns);

export function Beside({
  side,
  open,
  closeLabel,
  onClose,
  children,
}: {
  side: ReactNode;
  open: boolean;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const fits = useSideFits();
  return (
    <View className="flex-1 flex-row bg-background">
      {side && fits && open ? (
        <View className="w-72 border-r border-border bg-background">{side}</View>
      ) : null}
      <View className="flex-1">{children}</View>
      {side && !fits ? (
        <SideDrawer
          open={open}
          backdrop={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              onPress={onClose}
              className="flex-1 bg-foreground/30 dark:bg-background/70"
            />
          }
        >
          <View className="flex-1 border-r border-border bg-background">{side}</View>
        </SideDrawer>
      ) : null}
    </View>
  );
}

export function BesideProof({ proof, children }: { proof: ReactNode; children: ReactNode }) {
  return (
    <View className="flex-1 flex-row gap-2 px-2">
      <View className="max-w-md flex-[5]">{children}</View>
      <View className="flex-[6]">{proof}</View>
    </View>
  );
}
