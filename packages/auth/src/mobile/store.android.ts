import { appStore } from "./app-store.ts";
import type { PhoneStore, StoreLinks } from "./store.types.ts";

export function phoneStore(links: StoreLinks): PhoneStore | undefined {
  if (!links.playStoreUrl) return appStore(links);
  return {
    url: links.playStoreUrl,
    rateUrl: links.playStoreUrl,
    open: "update.googlePlay",
    cannotOpen: "update.googlePlay.cannotOpen",
  };
}
