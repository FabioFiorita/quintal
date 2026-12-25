import { expect } from "vitest";
import type { RejectsWith } from "../../testing/account-client.ts";

export const rejectsWith: RejectsWith = async (promise, status, code) => {
  await expect(promise).rejects.toMatchObject({ status, body: { error: code } });
};
