import type { IdTokenSignIn, SocialProvider } from "../contracts/schemas.ts";

export type SocialCredential = Omit<IdTokenSignIn, "provider">;

export interface NativeSignIn {
  providers: readonly SocialProvider[];
  credential: (provider: SocialProvider) => Promise<SocialCredential | null>;
}
