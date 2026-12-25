import { isOfflineError, refusedWith } from "@quintal/api/client";
import { accountErrorCodes, type AccountErrorCode } from "../contracts/schemas.ts";

const emailErrorCodes: readonly AccountErrorCode[] = ["invalid_email", "email_taken"];

export function accountFailure(error: unknown) {
  return accountErrorCodes.find((code) => refusedWith(error, code));
}

export function accountProblem(error: unknown) {
  const code = accountFailure(error);
  if (code) return `signIn.error.${code}` as const;
  if (isOfflineError(error)) return "offline.needsConnection";
  if (refusedWith(error, "not_signed_in")) return "error.notSignedIn";
  return "app.unexpectedError";
}

export function refusedForEmail(error: unknown) {
  return refusedWith(error, ...emailErrorCodes);
}
