import { useNavigation } from "expo-router";
import { useRef } from "react";
import { useWhileMounted } from "../ui/hooks/use-while-mounted.ts";

export function useFocusOnceOpen<Field extends { focus: () => void }>(on: boolean) {
  const field = useRef<Field>(null);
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
