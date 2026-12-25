import { expect, test } from "vitest";
import { codeChallenge, randomToken } from "./tokens.ts";

test("a token has 32 random bytes, and its challenge is the one RFC 7636 gives", async () => {
  expect(randomToken()).toMatch(/^[\w-]{43}$/);
  expect(randomToken()).not.toBe(randomToken());
  expect(await codeChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe(
    "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
  );
});
