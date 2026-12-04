import { accountFetch, httpAccount, type SessionStore } from "@quintal/auth/client";
import type { CapshugClient } from "../../../client.ts";
import { capshugAccount } from "../setup.ts";

export function createCapshugClient(
  baseUrl: string,
  options: { fetch?: typeof fetch; session?: SessionStore; appOrigin?: string } = {},
): CapshugClient {
  const request = accountFetch(options);
  return httpAccount({
    baseUrl,
    fetch: request,
    session: options.session,
    product: capshugAccount,
  });
}
