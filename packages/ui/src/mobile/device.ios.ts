import { Platform } from "react-native";
import type { Device } from "./navigation.ts";

export function currentDevice(): Device {
  return {
    platform: "ios",
    version: Platform.Version,
    tablet: Platform.OS === "ios" && Platform.isPad,
  };
}
