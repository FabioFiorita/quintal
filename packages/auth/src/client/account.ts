import type {
  AccountErrorCode,
  ChangeName,
  ChangePassword,
  Credentials,
  IdTokenSignIn,
  PasswordCheck,
  RequestPasswordReset,
  ResetPassword,
  Session,
  SignInMethod,
  SignInResult,
  SignOutDevice,
  SignedInDevice,
  SocialSignInLink,
  TwoFactorCode,
  TwoFactorSetup,
} from "../contracts/schemas.ts";

export type AccountFailureCode = AccountErrorCode | "not_signed_in";

export interface AccountClient {
  signUp(input: Credentials): Promise<Session>;
  signIn(input: Credentials): Promise<SignInResult>;
  signInWithIdToken(input: IdTokenSignIn): Promise<Session>;
  socialSignInLink(input: SocialSignInLink): Promise<string>;
  signInMethods(): Promise<SignInMethod[]>;
  addSignInMethod(input: IdTokenSignIn): Promise<SignInMethod[]>;
  addSignInMethodLink(input: SocialSignInLink): Promise<string>;
  verifyTwoFactor(input: TwoFactorCode): Promise<Session>;
  setUpTwoFactor(input: PasswordCheck): Promise<TwoFactorSetup>;
  confirmTwoFactor(input: TwoFactorCode): Promise<Session>;
  turnOffTwoFactor(input: PasswordCheck): Promise<void>;
  requestPasswordReset(input: RequestPasswordReset): Promise<void>;
  resetPassword(input: ResetPassword): Promise<void>;
  resendVerification(): Promise<void>;
  changeName(input: ChangeName): Promise<Session>;
  changePassword(input: ChangePassword): Promise<void>;
  signOut(): Promise<void>;
  signedInDevices(): Promise<SignedInDevice[]>;
  signOutDevice(input: SignOutDevice): Promise<void>;
  signOutOtherDevices(): Promise<void>;
  deleteAccount(): Promise<void>;
  session(signal?: AbortSignal): Promise<Session | null>;
}

export type AccountOperation = keyof AccountClient;

export interface AccountFailures {
  refused(status: number, body: { readonly error: AccountFailureCode }): Error;
  malformed(status: number, cause: unknown): Error;
}

export interface AccountProduct {
  readonly name: string;
  readonly failures: AccountFailures;
  readonly resetPasswordPath: string;
  readonly afterVerificationPath: string;
}
