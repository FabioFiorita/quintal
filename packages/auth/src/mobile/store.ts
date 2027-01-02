import { Platform } from "react-native";

export interface StoreLinks {
  appStoreUrl?: string | undefined;
  playStoreUrl?: string | undefined;
}

export type PhoneStore = NonNullable<ReturnType<typeof phoneStore>>;

export function phoneStore({ appStoreUrl, playStoreUrl }: StoreLinks) {
  if (Platform.OS === "android" && playStoreUrl)
    return {
      url: playStoreUrl,
      rateUrl: playStoreUrl,
      open: "update.googlePlay",
      cannotOpen: "update.googlePlay.cannotOpen",
    } as const;
  if (!appStoreUrl) return undefined;
  return {
    url: appStoreUrl,
    rateUrl: `${appStoreUrl}?action=write-review`,
    open: "update.appStore",
    cannotOpen: "update.cannotOpen",
  } as const;
}
