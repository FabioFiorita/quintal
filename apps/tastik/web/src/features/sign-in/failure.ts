import { TastikApiError } from "@tastik/client";
import { accountErrorCodes, type AccountErrorCode } from "@quintal/auth/contracts";

export function accountFailure(
  error: unknown,
): `signIn.error.${AccountErrorCode}` | "signIn.failure" {
  const code = error instanceof TastikApiError ? error.body.error : undefined;
  const known = accountErrorCodes.find((candidate) => candidate === code);
  return known ? `signIn.error.${known}` : "signIn.failure";
}
