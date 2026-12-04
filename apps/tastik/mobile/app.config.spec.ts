import { phoneSchemes } from "@tastik/contracts";
import { expect, test } from "vitest";
import { variants } from "./app.config.ts";

test("the server trusts every phone build's scheme, so sign-in works from each of them", () => {
  for (const { scheme } of Object.values(variants)) {
    expect(phoneSchemes, `Add "${scheme}" to phoneSchemes in @tastik/contracts`).toContain(scheme);
  }
});
