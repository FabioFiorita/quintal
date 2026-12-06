import { setBackgroundColorAsync } from "expo-system-ui";
import { useEffect } from "react";
import type { ColorValue } from "react-native";

export function useWindowBackground(color: ColorValue) {
  useEffect(() => {
    void setBackgroundColorAsync(color);
  }, [color]);
}
