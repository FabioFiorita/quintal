import { expect } from "vitest";
import type { RejectsWith } from "../../testing/account-client.ts";
import type { AccountFailureCode, AccountProduct } from "../account.ts";

export class Refused extends Error {
  readonly status: number;
  readonly code: AccountFailureCode;

  constructor(status: number, code: AccountFailureCode) {
    super(`Refused with HTTP ${status}: ${code}`);
    this.status = status;
    this.code = code;
  }
}

export const exampleProduct: AccountProduct & { origin: string } = {
  name: "Example",
  origin: "http://example.local",
  resetPasswordPath: "/reset-password",
  afterVerificationPath: "/",
  failures: {
    refused: (status, { error }) => new Refused(status, error),
    malformed: (status, cause) => new Error(`Malformed HTTP ${status}`, { cause }),
  },
};

export const rejectsWith: RejectsWith = async (promise, status, code) => {
  await expect(promise).rejects.toBeInstanceOf(Refused);
  await expect(promise).rejects.toMatchObject({ status, code });
};
