import { bucketInNode, testDatabase, testWorkerBindings } from "@quintal/api/testing";
import { testAccountServer } from "@quintal/server/testing";
import { createApp } from "./src/app.ts";
import { CloudError } from "./src/errors.ts";
import { r2Clips } from "./src/features/clips/files.ts";
import type { AccountDatabase, Hosting } from "./src/features/computers/store.ts";
import { porcelain } from "./src/product.ts";
import { cloudServices } from "./src/services.ts";
import type { Tunnel } from "./src/tunnels.ts";

export function pretendCloudflare() {
  const tunnels = new Map<string, Tunnel & { host: string }>();
  const online = new Set<string>();
  const cloudflare = { isDown: false };
  const answer = <Value>(value: Value) =>
    cloudflare.isDown ? Promise.reject(new CloudError("tunnel_failed")) : Promise.resolve(value);
  const hosting: Hosting = {
    tunnels: {
      async open(computerId, host) {
        await answer(null);
        const tunnel = { tunnelId: `tunnel-${computerId}`, dnsRecordId: `record-${computerId}` };
        tunnels.set(tunnel.tunnelId, { ...tunnel, host });
        return tunnel;
      },
      token: (tunnelId) => answer(`token for ${tunnelId}`),
      isOnline: (tunnelId) => answer(online.has(tunnelId)),
      async close({ tunnelId }) {
        await answer(null);
        tunnels.delete(tunnelId);
      },
    },
    hostFor: (label) => `porcelain-${label}.example.com`,
    owners: new Set(["ana@example.com", "bia@example.com"]),
  };
  return { cloudflare, hosting, online, tunnels };
}

export async function testApp(origin: string, hosting: Hosting, now?: () => string) {
  const [database, worker] = await Promise.all([
    testDatabase<AccountDatabase>(import.meta.url),
    testWorkerBindings<Env>(import.meta.url),
  ]);
  const own = cloudServices(database.db, r2Clips(bucketInNode(worker.env.CLIPS)), hosting);
  const server = testAccountServer(porcelain, {
    database,
    origin,
    app: createApp(),
    own,
    ...(now && { now }),
  });
  return {
    ...server,
    async dispose() {
      await Promise.all([server.dispose(), worker.dispose()]);
    },
  };
}
