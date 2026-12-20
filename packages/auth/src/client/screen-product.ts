import type { UseMutationResult } from "@tanstack/react-query";

export type AccountScreenValues = {
  email: string;
  key: string;
  device: string;
  browser: string;
  system: string;
  date: string;
};

const noValues: AccountScreenValues = {
  email: "",
  key: "",
  device: "",
  browser: "",
  system: "",
  date: "",
};

export interface AccountFailure {
  code: string | undefined;
  message: string;
}

export interface ScreenProduct<Key extends string> {
  translate: (key: Key, values: AccountScreenValues) => string;
  failure: (error: unknown) => AccountFailure;
}

export type AccountMutation<Input, Output = unknown> = Pick<
  UseMutationResult<Output, Error, Input>,
  "mutate" | "reset" | "isPending" | "isSuccess" | "isError" | "error" | "variables"
>;

export function wordsFor<Key extends string>({ translate }: ScreenProduct<Key>) {
  return (key: Key, values: Partial<AccountScreenValues> = {}) =>
    translate(key, { ...noValues, ...values });
}

export type VerifyEmailKey =
  | "verifyEmail.check"
  | "verifyEmail.lead"
  | "verifyEmail.notYet"
  | "verifyEmail.resend"
  | "verifyEmail.resent"
  | "verifyEmail.title"
  | "verifyEmail.useOther";
