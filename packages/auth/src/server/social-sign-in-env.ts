import type { SocialSignInOptions } from "./auth.ts";

export interface SocialSignInEnv {
  APPLE_CLIENT_ID?: string;
  APPLE_APP_BUNDLE_ID?: string;
  APPLE_TEAM_ID?: string;
  APPLE_KEY_ID?: string;
  APPLE_PRIVATE_KEY?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_IOS_CLIENT_ID?: string;
}

const set = (value: string | undefined) => (value?.trim() ? value.trim() : undefined);

export function socialSignInFromEnv(env: SocialSignInEnv): SocialSignInOptions {
  const apple = {
    clientId: set(env.APPLE_CLIENT_ID),
    teamId: set(env.APPLE_TEAM_ID),
    keyId: set(env.APPLE_KEY_ID),
    privateKey: set(env.APPLE_PRIVATE_KEY),
  };
  const google = {
    clientId: set(env.GOOGLE_CLIENT_ID),
    clientSecret: set(env.GOOGLE_CLIENT_SECRET),
  };
  return {
    ...(apple.clientId && apple.teamId && apple.keyId && apple.privateKey
      ? {
          apple: {
            clientId: apple.clientId,
            teamId: apple.teamId,
            keyId: apple.keyId,
            privateKey: apple.privateKey,
            appBundleIdentifier: set(env.APPLE_APP_BUNDLE_ID),
          },
        }
      : {}),
    ...(google.clientId && google.clientSecret
      ? {
          google: {
            clientId: google.clientId,
            clientSecret: google.clientSecret,
            iosClientId: set(env.GOOGLE_IOS_CLIENT_ID),
          },
        }
      : {}),
  };
}
