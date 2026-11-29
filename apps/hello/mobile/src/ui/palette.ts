import { dark, light, type ColorTokens } from "@hello/theme";
import { useColorScheme } from "react-native";

export function usePalette(): ColorTokens {
  return useColorScheme() === "dark" ? dark : light;
}
