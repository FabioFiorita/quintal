import { rejectionsAs } from "@quintal/api/client/testing";
import { testAccountClient, type AccountHarness, type AccountMailbox } from "@quintal/auth/testing";
import type { CapshugClient } from "../../../client.ts";
import { CapshugApiError } from "../../../product.ts";

export const rejectsWith = rejectionsAs(CapshugApiError);

export function testCapshugAccount<Client extends CapshugClient>(
  name: string,
  fresh: (mailbox: AccountMailbox) => AccountHarness<Client> | Promise<AccountHarness<Client>>,
) {
  testAccountClient<Client>(name, fresh, rejectsWith);
}
