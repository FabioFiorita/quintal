import { TastikApiError } from "@tastik/client";
import { signInErrorCodes, type SignInErrorCode } from "@tastik/contracts";

export function signInFailure(
  error: unknown,
): `signIn.error.${SignInErrorCode}` | "signIn.failure" {
  const code = error instanceof TastikApiError ? error.body.error : undefined;
  const known = signInErrorCodes.find((candidate) => candidate === code);
  return known ? `signIn.error.${known}` : "signIn.failure";
}
