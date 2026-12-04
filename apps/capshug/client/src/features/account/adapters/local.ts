import { localControls } from "@quintal/api/client/local";
import type { AccountOperation } from "@quintal/auth/client";
import { localAccount, type LocalAccountOptions } from "@quintal/auth/client/local";
import type { CapshugClient } from "../../../client.ts";
import { capshugAccount } from "../setup.ts";

export type LocalCapshugClientOptions = LocalAccountOptions;

export function createLocalCapshugClient(options: LocalCapshugClientOptions = {}) {
  const controls = localControls<AccountOperation>();

  const account = localAccount(
    options,
    { ...capshugAccount, origin: "http://capshug.local" },
    controls.runNext,
  );

  return {
    ...account.methods,
    failNext: controls.failNext,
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
