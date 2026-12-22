import { phoneOrigins } from "@capshug/contracts";
import { createAuth, type AuthOptions } from "@quintal/auth/server";
import { capshugEmailConfirmed } from "./email.ts";

export function capshugAuth({
  database,
  secret,
  origin,
  sendAccountEmail,
  deleteAccountData,
  socialSignIn,
  onDevicesSignedOut,
  waitUntil,
}: Pick<
  AuthOptions,
  | "database"
  | "secret"
  | "sendAccountEmail"
  | "deleteAccountData"
  | "socialSignIn"
  | "onDevicesSignedOut"
  | "waitUntil"
> & {
  origin: string;
}) {
  return createAuth({
    issuer: "Capshug",
    database,
    secret,
    baseURL: origin,
    trustedOrigins: [origin, ...phoneOrigins],
    sendAccountEmail,
    emailConfirmedPage: capshugEmailConfirmed,
    deleteAccountData,
    socialSignIn,
    onDevicesSignedOut,
    waitUntil,
  });
}
