import type { PhoneStore, StoreLinks } from "./store.types.ts";

export function appStore({ appStoreUrl }: StoreLinks): PhoneStore | undefined {
  if (!appStoreUrl) return undefined;
  return {
    url: appStoreUrl,
    rateUrl: `${appStoreUrl}?action=write-review`,
    open: "update.appStore",
    cannotOpen: "update.cannotOpen",
  };
}
