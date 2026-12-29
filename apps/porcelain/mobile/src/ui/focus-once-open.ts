import { useNavigation } from "expo-router";
import { useRef } from "react";
import type { TextInputInstance } from "react-native";
import { useWhileMounted } from "@quintal/ui/mobile";

export function useFocusOnceOpen(on: boolean) {
  const field = useRef<TextInputInstance>(null);
  const navigation = useNavigation();
  useWhileMounted(() => {
    const stop = navigation.addListener("transitionEnd" as never, () => {
      stop();
      if (on) field.current?.focus();
    });
    return stop;
  });
  return field;
}
