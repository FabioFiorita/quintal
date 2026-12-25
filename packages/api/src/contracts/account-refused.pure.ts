import { CodedError } from "./coded-error.pure.ts";

export const accountRefusalCodes = ["not_signed_in", "too_many_changes"] as const;

export type AccountRefusalCode = (typeof accountRefusalCodes)[number];

const statusFor: Record<AccountRefusalCode, 401 | 429> = {
  not_signed_in: 401,
  too_many_changes: 429,
};

export class AccountRefused extends CodedError<AccountRefusalCode> {
  override name = "AccountRefused";
  readonly status = statusFor[this.code];
}
