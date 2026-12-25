import { expect, test } from "vitest";
import { fromBase64Url, toBase64Url } from "./base64-url.pure.ts";

test("bytes and text go through a web address and come back whole", () => {
  const bytes = Uint8Array.from([251, 255, 191, 62, 63]);
  expect(toBase64Url(bytes)).toBe("-_-_Pj8");
  expect(fromBase64Url("-_-_Pj8")).toEqual(bytes);
  expect(new TextDecoder().decode(fromBase64Url(toBase64Url("João 💊")))).toBe("João 💊");
});
