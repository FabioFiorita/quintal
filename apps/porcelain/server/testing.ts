import { bucketInNode, testDatabase, testWorkerBindings } from "@quintal/api/testing";
import { sandboxIdentities } from "@quintal/auth/sandbox";
import { testAccountServer, testSecret } from "@quintal/server/testing";
import { createApp } from "./src/app.ts";
import { CloudError } from "./src/errors.ts";
import type { Bucket } from "./src/bucket.ts";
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

export async function testApp(origin: string, hosting: Hosting, askComputer: typeof fetch = fetch) {
  const [database, worker, { socialSignIn }] = await Promise.all([
    testDatabase<AccountDatabase>(import.meta.url),
    testWorkerBindings<{ MEDIA: Bucket }>(import.meta.url),
    sandboxIdentities(),
  ]);
  const media = bucketInNode(worker.env.MEDIA);
  const own = cloudServices(database.db, media, hosting, testSecret, askComputer);
  const server = testAccountServer(porcelain, {
    database,
    origin,
    app: createApp(),
    own,
    overrides: { socialSignIn },
  });
  return {
    ...server,
    confirmEmail: (email: string) =>
      database.db.prepare("UPDATE user SET email_verified = 1 WHERE email = ?").bind(email).run(),
    async storedFiles() {
      const { objects } = await media.list({ prefix: "" });
      return objects.map(({ key }) => key);
    },
    async dispose() {
      await Promise.all([server.dispose(), worker.dispose()]);
    },
  };
}
