export interface StoreLinks {
  appStoreUrl?: string | undefined;
  playStoreUrl?: string | undefined;
}

export interface PhoneStore {
  url: string;
  rateUrl: string;
  open: "update.appStore" | "update.googlePlay";
  cannotOpen: "update.cannotOpen" | "update.googlePlay.cannotOpen";
}
