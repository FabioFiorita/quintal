export {
  createAuth,
  type AppleSignInOptions,
  type Auth,
  type AuthOptions,
  type GoogleSignInOptions,
  type OnDevicesSignedOut,
  type SignedOutDevices,
  type SocialSignInOptions,
} from "./auth.ts";
export { socialSignInFromEnv, type SocialSignInEnv } from "./social-sign-in-env.ts";
export {
  accountEmails,
  type AccountEmail,
  type AccountEmailWording,
  type SendAccountEmail,
  type ServerWording,
} from "./email.ts";
export {
  appleAppSiteAssociationPath,
  appleAppSiteAssociationRoute,
} from "./routes/apple-app-site-association.ts";
export {
  desktopSignInPage,
  type DesktopSignInOptions,
  type DesktopSignInPage,
  type DesktopSignInWording,
} from "./desktop-sign-in.ts";
export {
  emailConfirmedPage,
  emailConfirmedPath,
  type EmailConfirmedPage,
  type EmailConfirmedWording,
} from "./email-confirmed.ts";
export {
  resetPasswordPage,
  type ResetPasswordPage,
  type ResetPasswordWording,
} from "./reset-password.ts";
export type { AccountPageBrand } from "./page.ts";
export { authRoute, type AuthDependencies } from "./routes/auth.ts";
export { resetPasswordRoute } from "./routes/reset-password.ts";
export { readerOf, type Reader } from "./reader.ts";
export { accountStore, rememberReader } from "./store.ts";
export { session, user } from "./tables.ts";
export { codeChallenge, randomToken } from "./tokens.ts";
