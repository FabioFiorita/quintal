import { sandboxPassword } from "@quintal/api/sandbox/address";
import type { AccountClient } from "../client/account.ts";
import { accountFetch, httpAccount } from "../client/adapters/http.ts";
import { openSandbox, type SandboxPerson } from "../sandbox/client.ts";
import { exampleAccount } from "./example-product.ts";

export type ExampleSandbox = Awaited<ReturnType<typeof exampleSandbox>>;

export type PrepareExample = (client: AccountClient, sandbox: ExampleSandbox) => Promise<unknown>;

export function exampleSandbox({
  host,
  fetch: send,
  ...person
}: SandboxPerson & { host: string; fetch?: typeof fetch }) {
  return openSandbox<AccountClient, unknown>({
    ...person,
    host,
    fetch: send,
    connect: ({ fetch: reach, session }) =>
      httpAccount({
        baseUrl: host,
        fetch: accountFetch({ fetch: reach, session }),
        session,
        product: exampleAccount,
      }),
  });
}

export async function turnOnTwoStep(client: AccountClient, { authenticatorCode }: ExampleSandbox) {
  const { backupCodes } = await client.setUpTwoFactor({ password: sandboxPassword });
  await client.confirmTwoFactor({ code: await authenticatorCode() });
  return backupCodes;
}
