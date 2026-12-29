import type { AccountScreenValues, ScreenProduct } from "../client/screen-product.ts";
import type { AccountWordingKey } from "../locales/index.ts";

export type WebAccountScreenKey = AccountWordingKey | "signIn.ended";

export type TranslateWebAccountScreen = (
  key: WebAccountScreenKey,
  values: AccountScreenValues,
) => string;

export type WebAccountScreenProduct = ScreenProduct<WebAccountScreenKey>;
