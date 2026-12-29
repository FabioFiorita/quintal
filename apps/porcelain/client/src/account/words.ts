import type { CloudErrorCode } from "@porcelain/contracts";
import type { TranslationKey } from "@porcelain/i18n";
import { accountFailure } from "@quintal/auth/client";
import { refusedWith } from "./client.ts";

export const linkComputerCommand = "node apps/porcelain/daemon/src/cli.ts link";

const refusals = {
  linking_closed: "account.failure.closed",
  not_signed_in: "error.notSignedIn",
  not_found: "account.failure.gone",
  too_many_computers: "account.failure.tooMany",
  tunnel_failed: "account.failure.tunnel",
} satisfies Partial<Record<CloudErrorCode, TranslationKey>>;

const known = Object.keys(refusals) as (keyof typeof refusals)[];

export function accountFailureWord(error: unknown): TranslationKey {
  const signIn = accountFailure(error);
  if (signIn) return `signIn.error.${signIn}`;
  const code = known.find((refused) => refusedWith(error, refused));
  return code ? refusals[code] : "failure.unknown";
}
