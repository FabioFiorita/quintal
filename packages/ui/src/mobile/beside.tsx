import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { SideDrawer } from "./motion.tsx";

export function useSide(stays: boolean) {
  const [hidden, setHidden] = useState(false);
  const [drawn, setDrawn] = useState(false);
  return {
    stays,
    open: stays ? !hidden : drawn,
    toggle: () => (stays ? setHidden(!hidden) : setDrawn(!drawn)),
    putAway: () => setDrawn(false),
  };
}

export function Beside({
  side,
  closeLabel,
  stays,
  open,
  putAway,
  children,
}: Omit<ReturnType<typeof useSide>, "toggle"> & {
  side: ReactNode;
  closeLabel: string;
  children: ReactNode;
}) {
  return (
    <View className={`flex-1 flex-row-reverse ${side ? "bg-background" : ""}`}>
      <View className="flex-1">{children}</View>
      {side && stays && open ? (
        <View className="w-80 border-r border-border bg-muted/40">{side}</View>
      ) : null}
      {side && !stays ? (
        <SideDrawer
          open={open}
          backdrop={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              onPress={putAway}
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
