import { accountFailure } from "@quintal/auth/client";
import type { Translate } from "@tastik/i18n";

export function accountProblem(t: Translate, error: unknown) {
  const code = accountFailure(error);
  return t(code ? `signIn.error.${code}` : "signIn.failure");
}
