import { useMutation, useQuery } from "@tanstack/react-query";
import type { AccountClient } from "./account.ts";
import { changeNameMutationOptions } from "./change-name.ts";
import { changePasswordMutationOptions } from "./change-password.ts";
import { deleteAccountMutationOptions } from "./delete-account.ts";
import { passwordResetHooks } from "./password-reset.ts";
import { resendVerificationMutationOptions } from "./resend-verification.ts";
import { sessionKey, sessionQueryOptions, type AccountScope } from "./session.ts";
import { signInMethodsHooks } from "./sign-in-methods.ts";
import { signInMutationOptions } from "./sign-in.ts";
import { signOutMutationOptions } from "./sign-out.ts";
import { signUpMutationOptions } from "./sign-up.ts";
import { signedInDevicesHooks } from "./signed-in-devices.ts";
import {
  signInWithIdTokenMutationOptions,
  socialSignInLinkMutationOptions,
} from "./social-sign-in.ts";
import { twoFactorHooks } from "./two-factor.ts";

export function accountHooks<Client extends AccountClient, Prefix extends string>(
  useAccount: () => Client,
  scope: AccountScope<Prefix>,
) {
  const options = {
    sessionQueryOptions: (account: Client) => sessionQueryOptions(account, scope),
    signInMutationOptions: (account: Client) => signInMutationOptions(account, scope),
    signInWithIdTokenMutationOptions: (account: Client) =>
      signInWithIdTokenMutationOptions(account, scope),
    socialSignInLinkMutationOptions: (account: Client) => socialSignInLinkMutationOptions(account),
    signUpMutationOptions: (account: Client) => signUpMutationOptions(account, scope),
    signOutMutationOptions: (account: Client) => signOutMutationOptions(account, scope),
    changeNameMutationOptions: (account: Client) => changeNameMutationOptions(account, scope),
    changePasswordMutationOptions: (account: Client) => changePasswordMutationOptions(account),
    deleteAccountMutationOptions: (account: Client) => deleteAccountMutationOptions(account, scope),
    resendVerificationMutationOptions: (account: Client) =>
      resendVerificationMutationOptions(account),
  };
  return {
    ...options,
    sessionKey: sessionKey(scope.prefix),
    useSession: () => useQuery(options.sessionQueryOptions(useAccount())),
    useSignIn: () => useMutation(options.signInMutationOptions(useAccount())),
    useSignInWithIdToken: () => useMutation(options.signInWithIdTokenMutationOptions(useAccount())),
    useSocialSignInLink: () => useMutation(options.socialSignInLinkMutationOptions(useAccount())),
    useSignUp: () => useMutation(options.signUpMutationOptions(useAccount())),
    useSignOut: () => useMutation(options.signOutMutationOptions(useAccount())),
    useChangeName: () => useMutation(options.changeNameMutationOptions(useAccount())),
    useChangePassword: () => useMutation(options.changePasswordMutationOptions(useAccount())),
    useDeleteAccount: () => useMutation(options.deleteAccountMutationOptions(useAccount())),
    useResendVerification: () =>
      useMutation(options.resendVerificationMutationOptions(useAccount())),
    ...passwordResetHooks(useAccount),
    ...signInMethodsHooks(useAccount, scope),
    ...signedInDevicesHooks(useAccount, scope),
    ...twoFactorHooks(useAccount, scope),
  };
}
