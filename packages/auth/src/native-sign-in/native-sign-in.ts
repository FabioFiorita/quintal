import type { IdTokenSignIn, SocialProvider } from "../contracts/schemas.ts";

export type SocialCredential = Omit<IdTokenSignIn, "provider">;

export interface NativeSignIn {
  providers: readonly SocialProvider[];
  credential: (provider: SocialProvider) => Promise<SocialCredential | null>;
}

export const appleUnfinishedCode = "ERR_REQUEST_UNKNOWN";

export class AppleSignInUnfinished extends Error {
  readonly code = appleUnfinishedCode;

  constructor() {
    super("Sign in with Apple ended without a credential or a cancel.");
    this.name = "AppleSignInUnfinished";
  }
}
