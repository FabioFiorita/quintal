import { followRequestedPages } from "@quintal/apple/mobile";
import { Linking, Platform } from "react-native";
import { useWhileAllowed } from "../../ui/index.ts";
import { requestedPageLink } from "./requested-page-link.ts";

const openRequestedPages = () =>
  followRequestedPages((path) => void Linking.openURL(requestedPageLink(path)));

export function OpenRequestedPages({ allowed }: { allowed: boolean }) {
  useWhileAllowed(allowed && Platform.OS === "ios", openRequestedPages);
  return null;
}
