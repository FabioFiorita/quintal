import type { AccountOperation } from "@quintal/auth/client";
import { localAccount, type LocalAccountOptions } from "@quintal/auth/client/local";
import type { CapshugClient } from "../../../client.ts";
import { capshugAccount } from "../setup.ts";

export type LocalCapshugClientOptions = LocalAccountOptions;

export function createLocalCapshugClient(options: LocalCapshugClientOptions = {}) {
  const nextCall = new Map<AccountOperation, () => Promise<void>>();

  async function runNext(operation: AccountOperation) {
    const action = nextCall.get(operation);
    nextCall.delete(operation);
    await action?.();
  }

  const account = localAccount(
    options,
    { ...capshugAccount, origin: "http://capshug.local" },
    runNext,
  );

  return {
    ...account.methods,
    failNext(operation: AccountOperation, error: Error) {
      if (nextCall.has(operation)) throw new Error(`A ${operation} control is already queued.`);
      nextCall.set(operation, () => Promise.reject(error));
    },
    requireAccount: () => account.requireAccount(),
    lastEmail: account.lastEmail,
    openLink: account.openLink,
  } satisfies CapshugClient & {
    failNext(operation: AccountOperation, error: Error): void;
    requireAccount(): unknown;
    lastEmail: typeof account.lastEmail;
    openLink: (link: string) => Promise<void>;
  };
}

export type LocalCapshugClient = ReturnType<typeof createLocalCapshugClient>;
