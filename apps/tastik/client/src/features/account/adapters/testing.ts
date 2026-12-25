import { testAccountClient, type AccountHarness, type AccountMailbox } from "@quintal/auth/testing";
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
}
