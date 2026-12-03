import { signInCodeLength } from "@tastik/contracts";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { bearer, emailOTP } from "better-auth/plugins";
import { localeFrom, type SendSignInCode } from "./email.ts";

export interface AuthOptions {
  database: BetterAuthOptions["database"];
  secret: string;
  baseURL: string;
  trustedOrigins: string[];
  sendSignInCode: SendSignInCode;
  deleteAccountData: (accountId: string) => Promise<void>;
}

export function createAuth({
  database,
  secret,
  baseURL,
  trustedOrigins,
  sendSignInCode,
  deleteAccountData,
}: AuthOptions) {
  const auth = betterAuth({
    database,
    secret,
    baseURL,
    basePath: "/api/auth",
    trustedOrigins,
    session: { freshAge: 0 },
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async (user) => deleteAccountData(user.id),
      },
    },
    plugins: [
      bearer(),
      emailOTP({
        otpLength: signInCodeLength,
        expiresIn: 300,
        allowedAttempts: 3,
        async sendVerificationOTP({ email, otp, type }, context) {
          if (type !== "sign-in") return;
          const locale = localeFrom(context?.request?.headers.get("accept-language"));
          await sendSignInCode({ email, code: otp, locale });
        },
      }),
    ],
  });
  return {
    handler: (request: Request) => auth.handler(request),
    accountId: async (request: Request) => {
      const result = await auth.api.getSession({ headers: request.headers });
      return result?.user.id ?? null;
    },
  };
}

export type Auth = ReturnType<typeof createAuth>;
