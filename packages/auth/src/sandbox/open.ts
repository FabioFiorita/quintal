import type { Sandbox, SandboxSettings } from "@quintal/api/sandbox/host";
import { createAuthTestServer } from "../server/testing.ts";
import { accountSandbox } from "./commands.ts";
import { sandboxIdentities } from "./identities.ts";

export async function openSandbox({ origin }: SandboxSettings) {
  const { socialSignIn } = await sandboxIdentities();
  const server = await createAuthTestServer({ origin, socialSignIn });
  return { ...accountSandbox(server), dispose: () => server.dispose() } satisfies Sandbox;
}
