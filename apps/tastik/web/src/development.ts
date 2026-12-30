import { sandboxPassword } from "@quintal/api/sandbox/address";
import { askSandbox, type SignedInSandbox } from "@quintal/api/sandbox/client";
import type { Reach } from "@quintal/auth/sandbox/client";
import type { TastikClient } from "@tastik/client";
import { connectTastikSandbox } from "@tastik/client/sandbox";
import { openStartingPoint } from "./starting-points.ts";

const sandboxKey = "development.sandbox";

export async function openSampleData(
  host: string,
  reach: Partial<Reach>,
  connect: (reach: Reach) => TastikClient,
) {
  const ask = (command: string, ...args: unknown[]) => askSandbox(host, reach.fetch, command, args);
  const start = new URLSearchParams(location.search).get("start");
  if (start) await ask("startOver");
  const userAgent = reach.session ? navigator.userAgent : "Tastik (iPhone 16; iOS 18.2)";
  const samples = (await ask("samples", { userAgent })) as SignedInSandbox;
  const client = connectTastikSandbox({ ...reach, host, connect });
  if (localStorage.getItem(sandboxKey) !== samples.id) {
    localStorage.clear();
    if (reach.session) await reach.session.set(samples.session);
    else await client.signIn({ email: "you@example.com", password: sandboxPassword });
    localStorage.setItem(sandboxKey, samples.id);
  }
  if (start) await openStartingPoint(client, start);
  return client;
}
