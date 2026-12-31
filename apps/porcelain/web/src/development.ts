import type { PorcelainClient } from "@porcelain/client";
import type { DesktopShell } from "@quintal/desktop/web";
import { appPath } from "@quintal/web";

interface Started {
  readonly email: string;
  readonly password: string;
  readonly order: string;
  readonly address: string | null;
}
export async function openStartingPoint({ server, reach }: DesktopShell, client: PorcelainClient) {
  if (!location.pathname.startsWith("/start/")) return;
  const answered = await reach.fetch(`${server}${location.pathname}`, {
    headers: { accept: "application/json" },
  });
  const { email, password, order, address } = (await answered.json()) as Started;
  localStorage.setItem("porcelain.changes", order);
  if (address) await client.signIn({ email, password });
  else await client.signOut();
  history.replaceState(null, "", appPath(address ?? "/sign-in"));
}
