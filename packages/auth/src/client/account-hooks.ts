import { clientHooks } from "@quintal/api/client";
import { useQuery } from "@tanstack/react-query";
import type { AccountClient } from "./account.ts";
import { changeNameMutationOptions } from "./change-name.ts";
import { changePasswordMutationOptions } from "./change-password.ts";
import { deleteAccountMutationOptions } from "./delete-account.ts";
import {
  requestPasswordResetMutationOptions,
  resetPasswordMutationOptions,
} from "./password-reset.ts";
import { resendVerificationMutationOptions } from "./resend-verification.ts";
import { sessionKey, sessionQueryOptions } from "./session.ts";
import {
  addSignInMethodLinkMutationOptions,
  addSignInMethodMutationOptions,
  signInMethodsQueryOptions,
} from "./sign-in-methods.ts";
import { signInMutationOptions } from "./sign-in.ts";
import { signOutMutationOptions } from "./sign-out.ts";
import { signUpMutationOptions } from "./sign-up.ts";
import {
  signedInDevicesQueryOptions,
  signOutDeviceMutationOptions,
  signOutOtherDevicesMutationOptions,
} from "./signed-in-devices.ts";
import {
  signInWithIdTokenMutationOptions,
  socialSignInLinkMutationOptions,
} from "./social-sign-in.ts";
import {
  confirmTwoFactorMutationOptions,
  setUpTwoFactorMutationOptions,
  turnOffTwoFactorMutationOptions,
  verifyTwoFactorMutationOptions,
} from "./two-factor.ts";

export function accountHooks<Client extends AccountClient, Prefix extends string>(
  useAccount: () => Client,
  prefix: Prefix,
) {
  const { change } = clientHooks<AccountClient>(useAccount);
  const ofProduct =
    <Options>(options: (account: AccountClient, prefix: string) => Options) =>
    (account: AccountClient) =>
      options(account, prefix);
  const readSession = (account: AccountClient) => sessionQueryOptions(account, prefix);
  const changeName = ofProduct(changeNameMutationOptions);
  const signOut = ofProduct(signOutMutationOptions);
  return {
    sessionKey: sessionKey(prefix),
    sessionQueryOptions: readSession,
    changeNameMutationOptions: changeName,
    signOutMutationOptions: signOut,
    useSession: () => useQuery(readSession(useAccount())),
    useChangeName: change(changeName),
    useSignOut: change(signOut),
    useSignIn: change(ofProduct(signInMutationOptions)),
    useSignInWithIdToken: change(ofProduct(signInWithIdTokenMutationOptions)),
    useSocialSignInLink: change(socialSignInLinkMutationOptions),
    useSignUp: change(ofProduct(signUpMutationOptions)),
    useChangePassword: change(changePasswordMutationOptions),
    useDeleteAccount: change(ofProduct(deleteAccountMutationOptions)),
    useResendVerification: change(resendVerificationMutationOptions),
    useRequestPasswordReset: change(requestPasswordResetMutationOptions),
    useResetPassword: change(resetPasswordMutationOptions),
    useSignInMethods: () => useQuery(signInMethodsQueryOptions(useAccount(), prefix)),
    useAddSignInMethod: change(ofProduct(addSignInMethodMutationOptions)),
    useAddSignInMethodLink: change(addSignInMethodLinkMutationOptions),
    useSignedInDevices: () => useQuery(signedInDevicesQueryOptions(useAccount(), prefix)),
    useSignOutDevice: change(ofProduct(signOutDeviceMutationOptions)),
    useSignOutOtherDevices: change(ofProduct(signOutOtherDevicesMutationOptions)),
    useVerifyTwoFactor: change(ofProduct(verifyTwoFactorMutationOptions)),
    useSetUpTwoFactor: change(setUpTwoFactorMutationOptions),
    useConfirmTwoFactor: change(ofProduct(confirmTwoFactorMutationOptions)),
    useTurnOffTwoFactor: change(ofProduct(turnOffTwoFactorMutationOptions)),
  };
}

export type AccountHooks = Omit<
  ReturnType<typeof accountHooks<AccountClient, string>>,
  "sessionKey" | "sessionQueryOptions"
>;
