import {
  GoogleSignin,
  isCancelledResponse,
  statusCodes,
} from "@react-native-google-signin/google-signin";
import { AppleAuthenticationScope, signInAsync } from "expo-apple-authentication";
import { CryptoDigestAlgorithm, digestStringAsync, getRandomBytes } from "expo-crypto";
import type { SocialProvider } from "../contracts/schemas.ts";
import {
  appleUnfinishedCode,
  AppleSignInUnfinished,
  type NativeSignIn,
  type SocialCredential,
} from "./native-sign-in.ts";

export interface NativeSignInOptions {
  platform: string;
  google: { webClientId?: string | undefined; iosClientId?: string | undefined };
}

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

const hasCode = (error: unknown, code: string) =>
  typeof error === "object" && error !== null && "code" in error && error.code === code;

async function appleCredential(): Promise<SocialCredential | null> {
  const nonce = hex(getRandomBytes(32));
  try {
    const credential = await signInAsync({
      requestedScopes: [AppleAuthenticationScope.FULL_NAME, AppleAuthenticationScope.EMAIL],
      nonce: await digestStringAsync(CryptoDigestAlgorithm.SHA256, nonce),
    });
    if (!credential.identityToken) throw new Error("Apple returned no identity token.");
    const given = credential.fullName?.givenName ?? undefined;
    const family = credential.fullName?.familyName ?? undefined;
    return {
      idToken: credential.identityToken,
      nonce,
      authorizationCode: credential.authorizationCode ?? undefined,
      name: given || family ? { given, family } : undefined,
    };
  } catch (error) {
    if (hasCode(error, "ERR_REQUEST_CANCELED")) return null;
    if (hasCode(error, appleUnfinishedCode)) throw new AppleSignInUnfinished();
    throw error;
  }
}

function googleSignIn(google: NativeSignInOptions["google"]) {
  let configured = false;
  return async (): Promise<SocialCredential | null> => {
    if (!configured) {
      GoogleSignin.configure({ webClientId: google.webClientId, iosClientId: google.iosClientId });
      configured = true;
    }
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();
      if (isCancelledResponse(response)) return null;
      if (!response.data.idToken) throw new Error("Google returned no ID token.");
      return { idToken: response.data.idToken };
    } catch (error) {
      if (hasCode(error, statusCodes.SIGN_IN_CANCELLED)) return null;
      throw error;
    }
  };
}

export function createNativeSignIn({ platform, google: ids }: NativeSignInOptions): NativeSignIn {
  const google = {
    webClientId: ids.webClientId?.trim() || undefined,
    iosClientId: ids.iosClientId?.trim() || undefined,
  };
  const offersGoogle =
    platform === "ios" ? Boolean(google.iosClientId) : Boolean(google.webClientId);
  const providers: SocialProvider[] = [
    ...(platform === "ios" ? (["apple"] as const) : []),
    ...(offersGoogle ? (["google"] as const) : []),
  ];
  const signInWithGoogle = googleSignIn(google);
  return {
    providers,
    async credential(provider) {
      if (!providers.includes(provider)) {
        throw new Error(`Sign in with ${provider} isn't offered on this phone.`);
      }
      return provider === "apple" ? appleCredential() : signInWithGoogle();
    },
  };
}
