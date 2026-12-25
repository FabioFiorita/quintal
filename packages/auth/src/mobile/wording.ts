import type { AccountScreenValues, ScreenProduct } from "../client/screen-product.ts";
import type { AccountWordingKey } from "../locales/index.ts";

export type AccountScreenKey =
  | AccountWordingKey
  | "deleteAccount.detail"
  | "deleteAccount.finalDetail"
  | "devices.signOutOneDetail"
  | "devices.signOutOthersDetail"
  | "help.systemSettings"
  | "signInMethods.inUseApple"
  | "signInMethods.inUseGoogle"
  | "signOut.detail"
  | "update.detail";

export type TranslateAccountScreen = (key: AccountScreenKey, values: AccountScreenValues) => string;

export type AccountScreenProduct = ScreenProduct<AccountScreenKey>;
