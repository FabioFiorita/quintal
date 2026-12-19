import { openRequestedPages } from "@quintal/apple/mobile";
import { useWhileMounted } from "../../ui/index.ts";
import { requestedPageLink } from "./requested-page-link.ts";

const open = () => openRequestedPages(requestedPageLink);

export function OpenRequestedPages() {
  useWhileMounted(open);
  return null;
}
