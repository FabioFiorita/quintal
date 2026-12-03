import { describe, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import { rejectsWith } from "../../lists/adapters/testing.ts";

export interface AccountSources {
  deliverCode(email: string, code: string): void;
}

export function testTastikAccount(
  name: string,
  freshClient: (sources: AccountSources) => TastikClient | Promise<TastikClient>,
) {
  describe(name, () => {
    async function signedOut() {
      const inbox = new Map<string, string>();
      const client = await freshClient({ deliverCode: (email, code) => inbox.set(email, code) });
      await client.signOut();
      return { client, inbox };
    }

    test("signs in with the emailed code and keeps the account until signing out", async () => {
      const { client, inbox } = await signedOut();
      expect(await client.session()).toBeNull();
      await rejectsWith(client.listLists(), 401, "not_signed_in");
      await client.sendSignInCode({ email: "ada@example.com" });
      const code = inbox.get("ada@example.com");
      expect(code).toMatch(/^\d{6}$/);
      const session = await client.signIn({ email: "ada@example.com", code: code ?? "" });
      expect(session.account.email).toBe("ada@example.com");
      expect(await client.session()).toEqual(session);
      expect(await client.listLists()).toEqual([]);
      await client.signOut();
      expect(await client.session()).toBeNull();
      await rejectsWith(client.listLists(), 401, "not_signed_in");
    });

    test("refuses a wrong code, then stops after three wrong tries", async () => {
      const { client, inbox } = await signedOut();
      await client.sendSignInCode({ email: "ada@example.com" });
      const code = inbox.get("ada@example.com") ?? "";
      const wrong = code === "000000" ? "111111" : "000000";
      for (let attempt = 0; attempt < 3; attempt++) {
        await rejectsWith(
          client.signIn({ email: "ada@example.com", code: wrong }),
          400,
          "invalid_code",
        );
      }
      await rejectsWith(
        client.signIn({ email: "ada@example.com", code }),
        403,
        "too_many_attempts",
      );
      expect(await client.session()).toBeNull();
    });

    test("deleting the account signs out and forgets its lists for good", async () => {
      const { client, inbox } = await signedOut();
      const signIn = async () => {
        await client.sendSignInCode({ email: "ada@example.com" });
        return client.signIn({
          email: "ada@example.com",
          code: inbox.get("ada@example.com") ?? "",
        });
      };
      const first = await signIn();
      const list = await client.createList({ id: client.newId(), name: "Packing", kind: "simple" });
      await client.createItem(list.id, { id: client.newId(), name: "Passport" });
      await client.deleteAccount();
      expect(await client.session()).toBeNull();
      await rejectsWith(client.listLists(), 401, "not_signed_in");
      const again = await signIn();
      expect(again.account.id).not.toBe(first.account.id);
      expect(await client.listLists()).toEqual([]);
    });

    test("asks for a sign-in before deleting an account", async () => {
      const { client } = await signedOut();
      await rejectsWith(client.deleteAccount(), 401, "not_signed_in");
    });

    test("refuses an address that isn't an email", async () => {
      const { client } = await signedOut();
      await rejectsWith(client.sendSignInCode({ email: "ada" }), 400, "invalid_email");
    });
  });
}
