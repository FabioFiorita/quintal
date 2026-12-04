import { phoneOrigins } from "@capshug/contracts";
import { createAuth, type AuthOptions } from "@quintal/auth/server";

export function capshugAuth({
  database,
  secret,
  origin,
  sendAccountEmail,
  deleteAccountData,
}: Pick<AuthOptions, "database" | "secret" | "sendAccountEmail" | "deleteAccountData"> & {
  origin: string;
}) {
  return createAuth({
    issuer: "Capshug",
    database,
    secret,
    baseURL: origin,
    trustedOrigins: [origin, ...phoneOrigins],
    sendAccountEmail,
    deleteAccountData,
  });
}
