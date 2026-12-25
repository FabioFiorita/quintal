import { useRef, type ReactNode } from "react";
import { Platform, ScrollView, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSettleAfterKeyboard } from "../ui/hooks/use-settle-after-keyboard.ts";
import { KeyboardScreen } from "./keyboard-screen.tsx";
import { readableWidth } from "./wide-screen.ts";

export function FormScreen({ children }: { children: ReactNode }) {
  const scroll = useRef<ScrollViewInstance>(null);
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
    >
      <View className={`${readableWidth} gap-5`}>{children}</View>
    </ScrollView>
  );
  return Platform.OS === "ios" ? form : <KeyboardScreen>{form}</KeyboardScreen>;
}
