import { socialProviders, type SocialProvider } from "../contracts/schemas.ts";
import type { SocialIdentity } from "../testing/identity-providers.ts";
import type { NativeSignIn, SocialCredential } from "./native-sign-in.ts";

export interface LocalNativeSignInOptions {
  providers?: readonly SocialProvider[];
  sign?: (provider: SocialProvider, identity: SocialIdentity) => string | Promise<string>;
}

const people: Record<SocialProvider, SocialIdentity> = {
  apple: {
    subject: "001234.local-apple",
    email: "local@privaterelay.appleid.com",
    privateEmail: true,
  },
  google: {
    subject: "100000000000000000001",
    email: "local.person@gmail.com",
    name: "Local Person",
  },
};

export function createLocalNativeSignIn({
  providers = socialProviders,
  sign = async (provider) => `unsigned-${provider}-token`,
}: LocalNativeSignInOptions = {}) {
  const cancelling = new Set<SocialProvider>();
  const nativeSignIn: NativeSignIn = {
    providers,
    async credential(provider): Promise<SocialCredential | null> {
      if (!providers.includes(provider)) {
        throw new Error(`Sign in with ${provider} isn't offered on this phone.`);
      }
      if (cancelling.delete(provider)) return null;
      return { idToken: await sign(provider, people[provider]) };
    },
  };
  return {
    nativeSignIn,
    cancelNext: (provider: SocialProvider) => {
      cancelling.add(provider);
    },
  };
}

function storeProviders(platform: string): readonly SocialProvider[] {
  return platform === "ios" ? ["apple", "google"] : ["google"];
}

export function developmentNativeSignIn(
  real: NativeSignIn,
  {
    platform,
    server,
    sign,
  }: { platform: string; server?: string; sign?: LocalNativeSignInOptions["sign"] },
): NativeSignIn {
  if (server) return real;
  const offered = storeProviders(platform);
  if (offered.every((provider) => real.providers.includes(provider))) return real;
  return createLocalNativeSignIn({ providers: offered, sign }).nativeSignIn;
}
