import { refusedWith } from "@quintal/api/client";
import { accountErrorCodes, type AccountErrorCode } from "../contracts/schemas.ts";

const emailErrorCodes: readonly AccountErrorCode[] = ["invalid_email", "email_taken"];

export function accountFailure(error: unknown) {
  return accountErrorCodes.find((code) => refusedWith(error, code));
}

export function refusedForEmail(error: unknown) {
  return refusedWith(error, ...emailErrorCodes);
}
