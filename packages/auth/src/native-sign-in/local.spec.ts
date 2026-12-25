import { describe } from "vitest";
import { createLocalNativeSignIn } from "./local.ts";
import { testNativeSignIn } from "./testing.ts";

describe("local native sign-in on an iPhone", () => {
  testNativeSignIn(["apple", "google"], () => createLocalNativeSignIn());
});

describe("local native sign-in on an Android phone", () => {
  testNativeSignIn(["google"], () => createLocalNativeSignIn({ providers: ["google"] }));
});
