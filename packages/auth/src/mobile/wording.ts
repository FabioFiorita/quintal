import type { UseMutationResult } from "@tanstack/react-query";

export type AccountScreenKey =
  | "account.cancel"
  | "account.resend"
  | "account.resent"
  | "account.signedInAs"
  | "account.signOut"
  | "account.unverified"
  | "account.verified"
  | "deleteAccount.action"
  | "deleteAccount.confirm"
  | "deleteAccount.detail"
  | "forgot.back"
  | "forgot.lead"
  | "forgot.sent"
  | "forgot.submit"
  | "forgot.title"
  | "signIn.email"
  | "signIn.emailPlaceholder"
  | "signIn.error.invalid_email"
  | "signIn.error.invalid_password"
  | "signIn.forgot"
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
  | "twoStep.title"
  | "twoStep.turnOff"
  | "twoStep.turnOn";

export type AccountScreenValues = {
  email: string;
  key: string;
};

export type TranslateAccountScreen = (key: AccountScreenKey, values: AccountScreenValues) => string;

export interface AccountFailure {
  code: string | undefined;
  message: string;
}

export interface AccountScreenProduct {
  translate: TranslateAccountScreen;
  failure: (error: unknown) => AccountFailure;
}

export type AccountMutation<Input, Output = unknown> = Pick<
  UseMutationResult<Output, Error, Input>,
  "mutate" | "isPending" | "isSuccess"
>;

export function wordsFor({ translate }: AccountScreenProduct) {
  return (key: AccountScreenKey, values: Partial<AccountScreenValues> = {}) =>
    translate(key, { email: "", key: "", ...values });
}
