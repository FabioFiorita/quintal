import { expect, test } from "vitest";
import { memorySessionStore } from "../session-store.ts";
import { httpAccount } from "./http.ts";
import { exampleAccount as product } from "../../testing/example-product.ts";

test("signing out offline still removes the session from the device", async () => {
  const session = memorySessionStore("token");
  const account = httpAccount({
    baseUrl: "https://example.test",
    fetch: async () => {
      throw new TypeError("offline");
    },
    session,
    product,
  });
  await expect(account.signOut()).rejects.toThrow("offline");
  expect(await session.get()).toBeNull();
});
