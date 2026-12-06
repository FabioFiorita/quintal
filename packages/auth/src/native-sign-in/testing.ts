import { expect, test } from "vitest";
import type { SocialProvider } from "../contracts/schemas.ts";
import type { NativeSignIn } from "./native-sign-in.ts";

export interface NativeSignInHarness {
  nativeSignIn: NativeSignIn;
  cancelNext: (provider: SocialProvider) => void;
}

export function testNativeSignIn(
  offered: readonly SocialProvider[],
  fresh: () => NativeSignInHarness | Promise<NativeSignInHarness>,
) {
  test("offers Apple first, then Google", async () => {
    const { nativeSignIn } = await fresh();
    expect(nativeSignIn.providers).toEqual(offered);
  });

  test.each(offered)("hands over the ID token %s signs", async (provider) => {
    const { nativeSignIn } = await fresh();
    const credential = await nativeSignIn.credential(provider);
    expect(credential?.idToken).toEqual(expect.any(String));
  });

  test.each(offered)("answers nothing when the person closes the %s sheet", async (provider) => {
    const { nativeSignIn, cancelNext } = await fresh();
    cancelNext(provider);
    expect(await nativeSignIn.credential(provider)).toBeNull();
    expect(await nativeSignIn.credential(provider)).not.toBeNull();
  });

  test("refuses a provider this phone doesn't offer", async () => {
    const { nativeSignIn } = await fresh();
    const missing = (["apple", "google"] as const).filter((p) => !offered.includes(p));
    for (const provider of missing) {
      await expect(nativeSignIn.credential(provider)).rejects.toThrow("isn't offered");
    }
  });
}
