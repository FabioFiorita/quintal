import type { DesktopShell } from "@quintal/desktop/web";
import { createTastikClient, type TastikClient } from "@tastik/client";

export async function startClient(shell: DesktopShell | undefined): Promise<{
  client: TastikClient;
  subscribe?: () => unknown;
}> {
  const server = shell?.server ?? window.location.origin;
  const reach = shell?.reach ?? {};
  const connect = (reached: typeof reach) =>
    createTastikClient(server, { newId: () => crypto.randomUUID(), ...reached });
  if (import.meta.env.DEV || import.meta.env.VITE_TASTIK_SAMPLES) {
    const { openSampleData } = await import("./development.ts");
    const client = await openSampleData(server, reach, connect);
    return { client, subscribe: client.subscribe };
  }
  return { client: connect(reach) };
}
