import { useRef, useState, type ReactNode } from "react";
import {
  Platform,
  ScrollView,
  View,
  type HostInstance,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRevealProblems, type FormSizes } from "../ui/hooks/use-reveal-problems.ts";
import { useSettleAfterKeyboard } from "../ui/hooks/use-settle-after-keyboard.ts";
import { ProblemSpotsContext, type ProblemSpots } from "./form-problems.ts";
import { KeyboardScreen } from "./keyboard-screen.tsx";
import { readableWidth } from "./wide-screen.ts";

export function FormScreen({
  children,
  failedSaves = 0,
}: {
  children: ReactNode;
  failedSaves?: number;
}) {
  const scroll = useRef<ScrollViewInstance>(null);
  const content = useRef<HostInstance>(null);
  const sizes = useRef<FormSizes>({ content: 0, viewport: 0 });
  const [spots] = useState<ProblemSpots>(() => new Set());
  const contentLaidOut = useRevealProblems(failedSaves, scroll, content, spots, sizes);
  const settle = useSettleAfterKeyboard(scroll, useSafeAreaInsets().bottom);
  const form = (
    <ScrollView
      ref={scroll}
      className="flex-1 bg-background"
      contentContainerClassName="px-5 pt-5 pb-10"
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      scrollToOverflowEnabled
      onScroll={Platform.OS === "ios" ? settle : undefined}
      scrollEventThrottle={16}
      keyboardShouldPersistTaps="handled"
      onLayout={({ nativeEvent }) => {
        sizes.current = { ...sizes.current, viewport: nativeEvent.layout.height };
      }}
      onContentSizeChange={(_width, height) => {
        sizes.current = { ...sizes.current, content: height };
        contentLaidOut();
      }}
    >
      <View ref={content} className={`${readableWidth} gap-5`}>
        <ProblemSpotsContext value={spots}>{children}</ProblemSpotsContext>
      </View>
    </ScrollView>
  );
  return Platform.OS === "ios" ? form : <KeyboardScreen>{form}</KeyboardScreen>;
}
