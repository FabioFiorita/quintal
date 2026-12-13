import { useNavigation } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, Text as NativeText, View } from "react-native";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import { SwipeActions } from "./motion.tsx";
import { fullScreenBackSwipe } from "./navigation.ts";
import { currentDevice } from "./stack-options.tsx";

export interface SwipeAction {
  readonly label: string;
  readonly danger?: boolean;
  readonly onPress: () => void;
}

const rightwardDragsGoToSwipeBack = Number.MAX_SAFE_INTEGER;

function useSystemTakesRightwardDrags() {
  const screensUnder = useNavigation().getState()?.index ?? 0;
  return fullScreenBackSwipe(currentDevice()) && screensUnder > 0;
}

export function SwipeRow({
  actions,
  children,
}: {
  actions: readonly SwipeAction[];
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const leaveRightwardDrags = useSystemTakesRightwardDrags() && !open;
  return (
    <ReanimatedSwipeable
      dragOffsetFromLeft={leaveRightwardDrags ? rightwardDragsGoToSwipeBack : undefined}
      onSwipeableWillOpen={() => setOpen(true)}
      onSwipeableWillClose={() => setOpen(false)}
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      renderRightActions={(progress, _translation, swipeable) => (
        <SwipeActions progress={progress}>
          <View className="flex-1 flex-row gap-2 pl-2">
            {actions.map(({ label, danger = false, onPress }) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() => {
                  swipeable.close();
                  onPress();
                }}
                className={`w-22 items-center justify-center rounded-2xl px-2 ${danger ? "bg-destructive" : "bg-muted active:opacity-80"}`}
              >
                <NativeText
                  className={`text-center font-sans text-[15px] font-semibold ${danger ? "text-primary-foreground" : "text-foreground"}`}
                >
                  {label}
                </NativeText>
              </Pressable>
            ))}
          </View>
        </SwipeActions>
      )}
    >
      {children}
    </ReanimatedSwipeable>
  );
}
