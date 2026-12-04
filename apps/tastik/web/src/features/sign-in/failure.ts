import { TastikApiError } from "@tastik/client";
import { accountErrorCodes, emailErrorCodes, type AccountErrorCode } from "@quintal/auth/contracts";

export function accountFailure(
  error: unknown,
): `signIn.error.${AccountErrorCode}` | "signIn.failure" {
  const code = error instanceof TastikApiError ? error.body.error : undefined;
  const known = accountErrorCodes.find((candidate) => candidate === code);
  return known ? `signIn.error.${known}` : "signIn.failure";
}

export function failsOnEmail(error: unknown) {
  return (
    error instanceof TastikApiError && emailErrorCodes.some((code) => code === error.body.error)
  );
}
