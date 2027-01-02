import { appStore } from "./app-store.ts";
import type { PhoneStore, StoreLinks } from "./store.types.ts";

export function phoneStore(links: StoreLinks): PhoneStore | undefined {
  return appStore(links);
}
