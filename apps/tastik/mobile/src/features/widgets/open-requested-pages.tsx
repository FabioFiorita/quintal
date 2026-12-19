import { openRequestedPages } from "@quintal/apple/mobile";
import { appLink } from "@tastik/contracts";
import { appLinkTo, useWhileMounted } from "../../ui/index.ts";

const open = () => openRequestedPages((path) => appLinkTo(appLink, path));

export function OpenRequestedPages() {
  useWhileMounted(open);
  return null;
}
