import type {
  AccountScreenValues,
  ScreenProduct,
  VerifyEmailKey,
} from "../client/screen-product.ts";

export type AccountScreenKey =
  | "account.cancel"
  | "account.security"
  | "account.signedInAs"
  | "account.signOut"
  | "deleteAccount.action"
  | "deleteAccount.confirm"
  | "deleteAccount.detail"
  | "forgot.lead"
  | "forgot.sent"
  | "forgot.submit"
  | "forgot.title"
  | "signIn.email"
  | "signIn.emailPlaceholder"
  | "signIn.error.invalid_email"
  | "signIn.error.invalid_password"
  | "signIn.forgot"
  | "signIn.or"
  | "signIn.password"
  | "signIn.submit"
  | "signIn.title"
  | "signIn.toSignUp"
  | "signIn.withApple"
  | "signIn.withGoogle"
  | "signOut.confirm"
  | "signOut.detail"
  | "signOutEverywhere.action"
  | "signOutEverywhere.confirm"
  | "signOutEverywhere.detail"
  | "signUp.lead"
  | "signUp.passwordHint"
  | "signUp.submit"
  | "signUp.title"
  | "signUp.toSignIn"
  | "twoStep.add"
  | "twoStep.backupLead"
  | "twoStep.backupTitle"
  | "twoStep.code"
  | "twoStep.codeLead"
  | "twoStep.confirm"
  | "twoStep.continue"
  | "twoStep.done"
  | "twoStep.key"
  | "twoStep.off"
  | "twoStep.on"
  | "twoStep.openApp"
  | "twoStep.password"
  | "twoStep.passwordLead"
  | "twoStep.statusOff"
  | "twoStep.statusOn"
  | "twoStep.title"
  | "twoStep.turnOff"
  | "twoStep.turnOn"
  | VerifyEmailKey;

export type TranslateAccountScreen = (key: AccountScreenKey, values: AccountScreenValues) => string;

export type AccountScreenProduct = ScreenProduct<AccountScreenKey>;
