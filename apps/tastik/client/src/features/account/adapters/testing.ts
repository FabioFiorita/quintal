import { testAccountClient, type AccountHarness, type AccountMailbox } from "@quintal/auth/testing";
import { describe, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import { rejectsWith } from "../../lists/adapters/testing.ts";

type TastikAccountHarness = Omit<AccountHarness<TastikClient>, "signedInOnly"> &
  Partial<Pick<AccountHarness<TastikClient>, "signedInOnly">>;

export function testTastikAccount(
  name: string,
  fresh: (mailbox: AccountMailbox) => TastikAccountHarness | Promise<TastikAccountHarness>,
) {
  testAccountClient<TastikClient>(
    name,
    async (mailbox) => ({
      signedInOnly: (client) => client.listLists(),
      ...(await fresh(mailbox)),
    }),
    rejectsWith,
  );

  describe(name, () => {
    test("deleting the account forgets its lists for good", async () => {
      const ada = { email: "ada@example.com", password: "correct horse battery" };
      const { client } = await fresh({ deliver: () => {} });
      await client.signOut();
      await client.signUp(ada);
      const list = await client.createList({ id: client.newId(), name: "Packing", kind: "simple" });
      await client.createItem(list.id, { id: client.newId(), name: "Passport" });
      await client.deleteAccount();
      await client.signUp(ada);
      expect(await client.listLists()).toEqual([]);
    });
  });
}
