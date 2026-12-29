import { Platform } from "react-native";
import type { Device } from "./navigation.ts";

export function currentDevice(): Device {
  return { platform: "android", version: Platform.Version, tablet: false };
}
