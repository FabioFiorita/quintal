import type { CloudErrorCode } from "@porcelain/contracts";
import { expect } from "vitest";

export async function expectRefusal(
  answered: Promise<Response>,
  status: number,
  error: CloudErrorCode,
) {
  const refused = await answered;
  expect(refused.status).toBe(status);
  expect(await refused.json()).toEqual({ error });
}
