import { z } from "zod";
import { CloudError } from "./errors.ts";

export interface Tunnel {
  tunnelId: string;
  dnsRecordId: string;
}

export interface Tunnels {
  open(computerId: string, host: string): Promise<Tunnel>;
  token(tunnelId: string): Promise<string>;
  isOnline(tunnelId: string): Promise<boolean>;
  close(tunnel: Tunnel): Promise<void>;
}

const madeSchema = z.object({ id: z.string().min(1) });
const statusSchema = z.object({ status: z.string() });

export function cloudflareTunnels(
  { accountId, zoneId, apiToken }: { accountId: string; zoneId: string; apiToken: string },
  request: typeof fetch = fetch,
): Tunnels {
  const tunnels = `/accounts/${accountId}/cfd_tunnel`;
  const records = `/zones/${zoneId}/dns_records`;

  async function call(method: string, path: string, body?: unknown) {
    const answered = await request(`https://api.cloudflare.com/client/v4${path}`, {
      method,
      headers: { authorization: `Bearer ${apiToken}`, "content-type": "application/json" },
      body: body === undefined ? null : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    }).catch((cause: unknown) => {
      throw new CloudError("tunnel_failed", { cause });
    });
    if (answered.ok) return z.object({ result: z.unknown() }).parse(await answered.json()).result;
    if (answered.status === 404 && method === "DELETE") return undefined;
    throw new CloudError("tunnel_failed", {
      cause: new Error(`Cloudflare answered ${answered.status} to a tunnel's ${method}.`),
    });
  }

  const closeTunnel = (tunnelId: string) => call("DELETE", `${tunnels}/${tunnelId}?cascade=true`);

  return {
    async open(computerId, host) {
      const { id: tunnelId } = madeSchema.parse(
        await call("POST", tunnels, { name: `porcelain ${computerId}`, config_src: "local" }),
      );
      try {
        const { id: dnsRecordId } = madeSchema.parse(
          await call("POST", records, {
            type: "CNAME",
            name: host,
            content: `${tunnelId}.cfargotunnel.com`,
            proxied: true,
            comment: "Porcelain: a linked computer",
          }),
        );
        return { tunnelId, dnsRecordId };
      } catch (error) {
        await closeTunnel(tunnelId);
        throw error;
      }
    },
    token: async (tunnelId) => z.string().parse(await call("GET", `${tunnels}/${tunnelId}/token`)),
    async isOnline(tunnelId) {
      const { status } = statusSchema.parse(await call("GET", `${tunnels}/${tunnelId}`));
      return status === "healthy" || status === "degraded";
    },
    async close({ tunnelId, dnsRecordId }) {
      await call("DELETE", `${records}/${dnsRecordId}`);
      await closeTunnel(tunnelId);
    },
  };
}
