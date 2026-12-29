import { useRef } from "react";
import type { ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSettleAfterKeyboard } from "../ui/hooks/use-settle-after-keyboard.ts";
import { FormScroll } from "./form-scroll.tsx";
import type { FormScreenProps } from "./form-screen.types.ts";

export function FormScreen({ children }: FormScreenProps) {
  const scroll = useRef<ScrollViewInstance>(null);
  const settle = useSettleAfterKeyboard(scroll, useSafeAreaInsets().bottom);
  return (
    <FormScroll ref={scroll} onScroll={settle}>
      {children}
    </FormScroll>
  );
}
