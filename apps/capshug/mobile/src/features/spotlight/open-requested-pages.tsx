import { followRequestedPages } from "@quintal/apple/mobile";
import { Linking, Platform } from "react-native";
import { useWhileMounted } from "../../ui/index.ts";
import { requestedPageLink } from "./requested-page-link.ts";

const openRequestedPages = () =>
  Platform.OS === "ios"
    ? followRequestedPages((path) => void Linking.openURL(requestedPageLink(path)))
    : () => {};

export function OpenRequestedPages() {
  useWhileMounted(openRequestedPages);
  return null;
}
