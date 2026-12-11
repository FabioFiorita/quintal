import { followRequestedPages } from "@quintal/apple/mobile";
import { router, type Href } from "expo-router";
import { Platform } from "react-native";
import { useWhileAllowed } from "../../ui/index.ts";

const openRequestedPages = () => followRequestedPages((path) => router.navigate(path as Href));

export function OpenRequestedPages({ allowed }: { allowed: boolean }) {
  useWhileAllowed(allowed && Platform.OS === "ios", openRequestedPages);
  return null;
}
