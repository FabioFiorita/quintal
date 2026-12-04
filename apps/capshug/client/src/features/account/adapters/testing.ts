import type { ApiErrorCode } from "@capshug/contracts";
import { testAccountClient, type AccountHarness, type AccountMailbox } from "@quintal/auth/testing";
import { expect } from "vitest";
import type { CapshugClient } from "../../../client.ts";
import { CapshugApiError } from "../../../errors.ts";

export async function rejectsWith(promise: Promise<unknown>, status: number, error: ApiErrorCode) {
  await expect(promise).rejects.toBeInstanceOf(CapshugApiError);
  await expect(promise).rejects.toMatchObject({ status, body: { error } });
}

export function testCapshugAccount<Client extends CapshugClient>(
  name: string,
  fresh: (mailbox: AccountMailbox) => AccountHarness<Client> | Promise<AccountHarness<Client>>,
) {
  testAccountClient<Client>(name, fresh, rejectsWith);
}
