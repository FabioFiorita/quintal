import type { IdTokenSignIn, SocialProvider } from "../contracts/schemas.ts";

export type SocialCredential = Omit<IdTokenSignIn, "provider">;

export interface NativeSignIn {
  providers: readonly SocialProvider[];
  credential: (provider: SocialProvider) => Promise<SocialCredential | null>;
}

export class AppleSignInUnfinished extends Error {
  constructor() {
    super("Sign in with Apple ended without a credential or a cancel.");
    this.name = "AppleSignInUnfinished";
  }
}
