import type {
  AccountScreenValues,
  ScreenProduct,
  VerifyEmailKey,
} from "../client/screen-product.ts";

export type WebAccountScreenKey =
  | "account.cancel"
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
  | "signIn.error.invalid_reset_link"
  | "signIn.forgot"
  | "signIn.or"
  | "signIn.password"
  | "signIn.submit"
  | "signIn.title"
  | "signIn.toSignUp"
  | "signIn.withApple"
  | "signIn.withGoogle"
  | "signInMethods.addApple"
  | "signInMethods.addGoogle"
  | "signInMethods.addPassword"
  | "signInMethods.added"
  | "signInMethods.apple"
  | "signInMethods.google"
  | "signInMethods.inUseApple"
  | "signInMethods.inUseGoogle"
  | "signInMethods.password"
  | "signInMethods.passwordAdded"
  | "signInMethods.passwordConfirm"
  | "signInMethods.passwordDetail"
  | "signInMethods.passwordSend"
  | "signInMethods.passwordSent"
  | "signInMethods.title"
  | "signUp.lead"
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
