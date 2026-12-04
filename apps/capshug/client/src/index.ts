export type { CapshugClient } from "./client.ts";
export { CapshugApiError, CapshugContractError, endsSession } from "./errors.ts";
export { CapshugClientProvider, useCapshugClient } from "./provider.ts";
export { createCapshugClient } from "./features/account/adapters/http.ts";
export {
  createCapshugQueryClient,
  type CapshugQueryClientOptions,
} from "./features/account/query-client.ts";
export {
  deleteAccountMutationOptions,
  useDeleteAccount,
} from "./features/account/delete-account.ts";
export {
  requestPasswordResetMutationOptions,
  resetPasswordMutationOptions,
  useRequestPasswordReset,
  useResetPassword,
} from "./features/account/password-reset.ts";
export {
  resendVerificationMutationOptions,
  useResendVerification,
} from "./features/account/resend-verification.ts";
export { sessionQueryOptions, useSession } from "./features/account/session.ts";
export { signInMutationOptions, useSignIn } from "./features/account/sign-in.ts";
export {
  signOutEverywhereMutationOptions,
  useSignOutEverywhere,
} from "./features/account/sign-out-everywhere.ts";
export { signOutMutationOptions, useSignOut } from "./features/account/sign-out.ts";
export { signUpMutationOptions, useSignUp } from "./features/account/sign-up.ts";
export {
  confirmTwoFactorMutationOptions,
  setUpTwoFactorMutationOptions,
  turnOffTwoFactorMutationOptions,
  useConfirmTwoFactor,
  useSetUpTwoFactor,
  useTurnOffTwoFactor,
  useVerifyTwoFactor,
  verifyTwoFactorMutationOptions,
} from "./features/account/two-factor.ts";
