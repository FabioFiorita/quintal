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
  localeFrom,
  type AccountEmail,
  type AccountEmailLocale,
  type AccountEmailWording,
  type SendAccountEmail,
  type TranslateAccountEmail,
} from "./email.ts";
export {
  appleAppSiteAssociation,
  appleAppSiteAssociationPath,
  appleAppSiteAssociationRoute,
} from "./routes/apple-app-site-association.ts";
export {
  desktopSignInPage,
  desktopSignInPaths,
  type DesktopSignInOptions,
  type DesktopSignInPage,
  type DesktopSignInWording,
  type TranslateDesktopSignIn,
} from "./desktop-sign-in.ts";
export {
  emailConfirmedPage,
  emailConfirmedPath,
  type EmailConfirmedPage,
  type EmailConfirmedWording,
  type TranslateEmailConfirmed,
} from "./email-confirmed.ts";
export {
  resetPasswordPage,
  resetPasswordPath,
  type ResetPasswordPage,
  type ResetPasswordWording,
  type TranslateResetPassword,
} from "./reset-password.ts";
export type { AccountPageBrand } from "./page.ts";
export { authRoute, type AuthDependencies } from "./routes/auth.ts";
export { resetPasswordRoute } from "./routes/reset-password.ts";
export { readerOf, type Reader } from "./reader.ts";
export { accountStore, rememberReader } from "./store.ts";
export { account, session, twoFactor, user, verification } from "./tables.ts";
