import type { ApiErrorCode } from "@capshug/contracts";
import { expect } from "vitest";
import { CapshugApiError } from "../../../errors.ts";

export async function rejectsWith(promise: Promise<unknown>, status: number, error: ApiErrorCode) {
  await expect(promise).rejects.toBeInstanceOf(CapshugApiError);
  await expect(promise).rejects.toMatchObject({ status, body: { error } });
}
