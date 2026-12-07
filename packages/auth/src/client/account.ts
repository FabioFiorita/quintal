import type {
  AccountErrorCode,
  ChangeName,
  Credentials,
  IdTokenSignIn,
  PasswordCheck,
  RequestPasswordReset,
  ResetPassword,
  Session,
  SignInMethod,
  SignInResult,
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
  /** The ways the signed-in account can sign in. */
  signInMethods(): Promise<SignInMethod[]>;
  /** Adds Apple or Google to the signed-in account with the token the phone's sheet returned. */
  addSignInMethod(input: IdTokenSignIn): Promise<SignInMethod[]>;
  /** Starts adding Apple or Google in the browser; it comes back to `returnTo`. */
  addSignInMethodLink(input: SocialSignInLink): Promise<string>;
  verifyTwoFactor(input: TwoFactorCode): Promise<Session>;
  setUpTwoFactor(input: PasswordCheck): Promise<TwoFactorSetup>;
  confirmTwoFactor(input: TwoFactorCode): Promise<Session>;
  turnOffTwoFactor(input: PasswordCheck): Promise<void>;
  requestPasswordReset(input: RequestPasswordReset): Promise<void>;
  resetPassword(input: ResetPassword): Promise<void>;
  resendVerification(): Promise<void>;
  changeName(input: ChangeName): Promise<Session>;
  signOut(): Promise<void>;
  signOutEverywhere(): Promise<void>;
  deleteAccount(): Promise<void>;
  session(signal?: AbortSignal): Promise<Session | null>;
}

export type AccountOperation = keyof AccountClient;

export interface AccountFailures {
  refused(status: number, code: AccountFailureCode): Error;
  malformed(status: number, cause: unknown): Error;
}

export interface AccountProduct {
  readonly name: string;
  readonly failures: AccountFailures;
  readonly resetPasswordPath: string;
  readonly afterVerificationPath: string;
}
