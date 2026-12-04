import { expect } from "vitest";
import { testAccountClient, type RejectsWith } from "../../testing/account-client.ts";
import type { AccountFailureCode, AccountProduct } from "../account.ts";
import { localAccount, localAuthenticatorCode, type LocalAccountOptions } from "./local.ts";

class Refused extends Error {
  readonly status: number;
  readonly code: AccountFailureCode;

  constructor(status: number, code: AccountFailureCode) {
    super(`Refused with HTTP ${status}: ${code}`);
    this.status = status;
    this.code = code;
  }
}

const product: AccountProduct & { origin: string } = {
  name: "Example",
  origin: "http://example.local",
  resetPasswordPath: "/reset-password",
  afterVerificationPath: "/",
  failures: {
    refused: (status, code) => new Refused(status, code),
    malformed: (status, cause) => new Error(`Malformed HTTP ${status}`, { cause }),
  },
};

const rejectsWith: RejectsWith = async (promise, status, code) => {
  await expect(promise).rejects.toBeInstanceOf(Refused);
  await expect(promise).rejects.toMatchObject({ status, code });
};

function device(options: LocalAccountOptions) {
  const account = localAccount(options, product, async () => {});
  return { ...account.methods, account };
}

testAccountClient<ReturnType<typeof device>>(
  "in-memory account",
  (mailbox) => {
    const client = device({ deliverEmail: mailbox.deliver });
    return {
      client,
      freshDevice: () => client,
      openLink: client.account.openLink,
      authenticatorCode: async () => localAuthenticatorCode,
      signedInOnly: async (signedIn) => signedIn.account.requireAccount(),
    };
  },
  rejectsWith,
);
