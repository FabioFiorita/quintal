import type {
  AccountScreenValues,
  ScreenProduct,
  VerifyEmailKey,
} from "../client/screen-product.ts";

export type WebAccountScreenKey =
  | "accountPage.open"
  | "forgot.back"
  | "forgot.lead"
  | "forgot.sent"
  | "forgot.submit"
  | "forgot.title"
  | "reset.done"
  | "reset.password"
  | "reset.submit"
  | "reset.title"
  | "signIn.email"
  | "signIn.ended"
  | "signIn.error.invalid_email"
  | "signIn.error.invalid_password"
  | "signIn.error.invalid_reset_link"
  | "signIn.error.wrong_code"
  | "signIn.forgot"
  | "signIn.inBrowser"
  | "signIn.inBrowserCancel"
  | "signIn.inBrowserFailed"
  | "signIn.or"
  | "signIn.password"
  | "signIn.submit"
  | "signIn.title"
  | "signIn.toSignUp"
  | "signIn.withApple"
  | "signIn.withGoogle"
  | "signUp.passwordHint"
  | "signUp.submit"
  | "signUp.title"
  | "signUp.toSignIn"
  | "twoStep.code"
  | "twoStep.codeLead"
  | "twoStep.continue"
  | "twoStep.title"
  | VerifyEmailKey;

export type TranslateWebAccountScreen = (
  key: WebAccountScreenKey,
  values: AccountScreenValues,
) => string;

export type WebAccountScreenProduct = ScreenProduct<WebAccountScreenKey>;
