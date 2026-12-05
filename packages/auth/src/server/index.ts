export {
  createAuth,
  type AppleSignInOptions,
  type Auth,
  type AuthOptions,
  type GoogleSignInOptions,
  type SocialSignInOptions,
} from "./auth.ts";
export {
  accountEmails,
  localeFrom,
  type AccountEmail,
  type AccountEmailLocale,
  type AccountEmailWording,
  type SendAccountEmail,
  type TranslateAccountEmail,
} from "./email.ts";
export { authRoute, type AuthDependencies } from "./routes/auth.ts";
export { accountStore } from "./store.ts";
export { account, session, twoFactor, user, verification } from "./tables.ts";
