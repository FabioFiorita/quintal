import { rejectionsAs } from "@quintal/api/client/testing";
import { testAccountClient, type AccountHarness, type AccountMailbox } from "@quintal/auth/testing";
import type { TastikClient } from "../../../client.ts";
import { TastikApiError } from "../../../product.ts";

export const rejectsWith = rejectionsAs(TastikApiError);

export function testTastikAccount(
  name: string,
  fresh: (
    mailbox: AccountMailbox,
  ) => Promise<Omit<AccountHarness<TastikClient>, "signedInOnly">>,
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
