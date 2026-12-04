import { createAuth, type AuthOptions } from "@quintal/auth/server";

export function capshugAuth({
  database,
  secret,
  origin,
  sendAccountEmail,
}: Pick<AuthOptions, "database" | "secret" | "sendAccountEmail"> & { origin: string }) {
  return createAuth({
    issuer: "Capshug",
    database,
    secret,
    baseURL: origin,
    trustedOrigins: [origin],
    sendAccountEmail,
    deleteAccountData: async () => {},
  });
}
