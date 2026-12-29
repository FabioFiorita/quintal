import type { Hosting } from "./features/computers/store.ts";
import { cloudflareTunnels } from "./tunnels.ts";

interface HostingEnv {
  CLOUDFLARE_ACCOUNT_ID: string;
  TUNNEL_ZONE_ID: string;
  TUNNEL_HOST: string;
  TUNNEL_API_TOKEN: string;
  COMPUTER_OWNERS: string;
}

const emails = (written: string) =>
  new Set(
    written
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );

export function hostingFrom(env: HostingEnv): Hosting {
  return {
    tunnels: cloudflareTunnels({
      accountId: env.CLOUDFLARE_ACCOUNT_ID,
      zoneId: env.TUNNEL_ZONE_ID,
      apiToken: env.TUNNEL_API_TOKEN,
    }),
    hostFor: (label) => env.TUNNEL_HOST.replace("*", label),
    owners: env.COMPUTER_OWNERS === "everyone" ? "everyone" : emails(env.COMPUTER_OWNERS),
  };
}
