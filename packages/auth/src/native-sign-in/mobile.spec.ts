import { beforeEach, describe, expect, test, vi } from "vitest";
import type { SocialProvider } from "../contracts/schemas.ts";
import { createNativeSignIn } from "./mobile.ts";
import { AppleSignInUnfinished } from "./native-sign-in.ts";
import { testNativeSignIn } from "./testing.ts";

const phone = vi.hoisted(() => ({
  cancelling: new Set<string>(),
  cancelGoogleByThrowing: false,
  appleNonces: [] as (string | undefined)[],
  configured: [] as unknown[],
  failure: undefined as Error | undefined,
  fullName: null as { givenName: string | null; familyName: string | null } | null,
}));

vi.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  getRandomBytes: (count: number) => crypto.getRandomValues(new Uint8Array(count)),
  digestStringAsync: async (algorithm: string, data: string) =>
    Array.from(
      new Uint8Array(await crypto.subtle.digest(algorithm, new TextEncoder().encode(data))),
      (byte) => byte.toString(16).padStart(2, "0"),
    ).join(""),
}));

vi.mock("expo-apple-authentication", () => ({
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
  signInAsync: async ({ nonce }: { nonce?: string }) => {
    phone.appleNonces.push(nonce);
    if (phone.failure) throw phone.failure;
    if (phone.cancelling.delete("apple")) {
      throw Object.assign(new Error("The user canceled"), { code: "ERR_REQUEST_CANCELED" });
    }
    return {
      identityToken: "apple.identity.token",
      authorizationCode: "apple-authorization-code",
      fullName: phone.fullName,
    };
  },
}));

vi.mock("@react-native-google-signin/google-signin", () => ({
  statusCodes: { SIGN_IN_CANCELLED: "SIGN_IN_CANCELLED" },
  isCancelledResponse: (response: { type: string }) => response.type === "cancelled",
  GoogleSignin: {
    configure: (options: unknown) => phone.configured.push(options),
    hasPlayServices: async () => true,
    signIn: async () => {
      if (phone.cancelling.delete("google")) {
        if (phone.cancelGoogleByThrowing) {
          throw Object.assign(new Error("cancelled"), { code: "SIGN_IN_CANCELLED" });
        }
        return { type: "cancelled", data: null };
      }
      return { type: "success", data: { idToken: "google.id.token" } };
    },
  },
}));

beforeEach(() => {
  phone.cancelling.clear();
  phone.cancelGoogleByThrowing = false;
  phone.appleNonces.length = 0;
  phone.configured.length = 0;
  phone.failure = undefined;
  phone.fullName = null;
});

const google = { webClientId: "web.apps.googleusercontent.com", iosClientId: "ios.apps" };
const harness = (platform: string) => () => ({
  nativeSignIn: createNativeSignIn({ platform, google }),
  cancelNext: (provider: SocialProvider) => phone.cancelling.add(provider),
});

describe("native sign-in on an iPhone", () => {
  testNativeSignIn(["apple", "google"], harness("ios"));
});

describe("native sign-in on an Android phone", () => {
  testNativeSignIn(["google"], harness("android"));
});

test("asks Apple to sign a hash of the nonce, and hands the server the nonce itself", async () => {
  const credential = await createNativeSignIn({ platform: "ios", google: {} }).credential("apple");
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(credential?.nonce ?? ""),
  );
  const hashed = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  expect(credential?.nonce).toMatch(/^[0-9a-f]{64}$/);
  expect(phone.appleNonces).toEqual([hashed]);
  expect(credential).toMatchObject({
    idToken: "apple.identity.token",
    authorizationCode: "apple-authorization-code",
  });
});

test("passes on the name Apple shares the first time only", async () => {
  const signIn = createNativeSignIn({ platform: "ios", google: {} });
  phone.fullName = { givenName: "Ana", familyName: null };
  expect((await signIn.credential("apple"))?.name).toEqual({ given: "Ana", family: undefined });
  phone.fullName = null;
  expect((await signIn.credential("apple"))?.name).toBeUndefined();
});

test("offers Google only where its client ID is set", () => {
  expect(createNativeSignIn({ platform: "ios", google: {} }).providers).toEqual(["apple"]);
  expect(createNativeSignIn({ platform: "ios", google: { webClientId: "web" } }).providers).toEqual(
    ["apple"],
  );
  expect(createNativeSignIn({ platform: "android", google: {} }).providers).toEqual([]);
});

test("sets Google up once, with both client IDs", async () => {
  const signIn = createNativeSignIn({ platform: "ios", google });
  await signIn.credential("google");
  await signIn.credential("google");
  expect(phone.configured).toEqual([google]);
});

test("treats Google's thrown cancel like a closed sheet", async () => {
  phone.cancelGoogleByThrowing = true;
  phone.cancelling.add("google");
  expect(await createNativeSignIn({ platform: "android", google }).credential("google")).toBeNull();
});

test("lets any other failure reach the screen", async () => {
  phone.failure = new Error("The network connection was lost.");
  await expect(createNativeSignIn({ platform: "ios", google }).credential("apple")).rejects.toThrow(
    "network connection",
  );
});

test("reports an Apple sign-in iOS ends without saying why, like closing its no-Apple-Account alert", async () => {
  phone.failure = Object.assign(
    new Error("The authorization attempt failed for an unknown reason"),
    {
      code: "ERR_REQUEST_UNKNOWN",
    },
  );
  await expect(
    createNativeSignIn({ platform: "ios", google }).credential("apple"),
  ).rejects.toBeInstanceOf(AppleSignInUnfinished);
});
