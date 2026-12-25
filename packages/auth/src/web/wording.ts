import type { AccountScreenValues, ScreenProduct } from "../client/screen-product.ts";
import type { AccountWordingKey } from "../locales/index.ts";

export type WebAccountScreenKey =
  | AccountWordingKey
  | "forgot.back"
  | "reset.done"
  | "signIn.ended"
  | "signIn.inBrowser"
  | "signIn.inBrowserCancel"
  | "signIn.inBrowserFailed"
  | "signUp.title";

export type TranslateWebAccountScreen = (
  key: WebAccountScreenKey,
  values: AccountScreenValues,
) => string;

export type WebAccountScreenProduct = ScreenProduct<WebAccountScreenKey>;
