import { describe, expect, test } from "vitest";
import { createLocalNativeSignIn, developmentNativeSignIn } from "./local.ts";
import { testNativeSignIn } from "./testing.ts";

describe("local native sign-in on an iPhone", () => {
  testNativeSignIn(["apple", "google"], () => createLocalNativeSignIn());
});

describe("local native sign-in on an Android phone", () => {
  testNativeSignIn(["google"], () => createLocalNativeSignIn({ providers: ["google"] }));
});

describe("sign-in on a development build", () => {
  const without = createLocalNativeSignIn({ providers: [] }).nativeSignIn;

  test("offers the store build's buttons, Apple and Google on iPhone and Google on Android, with a pretend person when the build has no client IDs", async () => {
    const iPhone = developmentNativeSignIn(without, { platform: "ios" });
    const android = developmentNativeSignIn(without, { platform: "android" });
    expect(iPhone.providers).toEqual(["apple", "google"]);
    expect(android.providers).toEqual(["google"]);
    await expect(android.credential("google")).resolves.toMatchObject({
      idToken: expect.any(String),
    });
  });

  test("keeps the real sign-in when the build has every client ID the store build uses", () => {
    const real = createLocalNativeSignIn({ providers: ["google"] }).nativeSignIn;
    expect(developmentNativeSignIn(real, { platform: "android" })).toBe(real);
  });

  test("keeps the real sign-in when the build talks to a real server, which refuses a pretend person", () => {
    expect(
      developmentNativeSignIn(without, { platform: "android", server: "http://localhost:8787" }),
    ).toBe(without);
  });
});
