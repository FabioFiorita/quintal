import { accountLinkSchema } from "@porcelain/contracts";
import { localSite, localTunnels } from "../../../tooling/verify/local-sites.ts";
import { pretendCloudflare, testApp } from "./testing.ts";

export const person = { email: "ana@example.com", password: "correct horse battery" };

export async function startAway({
  folder,
  pages,
  port,
  devicePorts = [],
}: {
  folder: string;
  pages: (request: Request) => Promise<Response>;
  port?: number;
  devicePorts?: readonly number[];
}) {
  const [site, tunnels] = await Promise.all([localSite(port), localTunnels(folder)]);
  const { origin } = site;
  const cloudflare = pretendCloudflare();
  const server = await testApp(origin, cloudflare.hosting);
  const seenByDevices = new Map<string, string>();
  site.answer(async (request) => {
    cloudflare.online.clear();
    for (const { tunnelId, host } of cloudflare.tunnels.values()) {
      if (tunnels.isUp(host)) cloudflare.online.add(tunnelId);
    }
    const isServer = /^\/(?:api\/|reset-password)/.test(new URL(request.url).pathname);
    if (!isServer) return pages(request);
    const answered = await server.fetch(request);
    if (seenByDevices.size === 0 || !request.url.endsWith("/visits")) return answered;
    let text = await answered.text();
    for (const [host, seen] of seenByDevices) text = text.replace(`https://${host}`, seen);
    return new Response(text, answered);
  });

  const post = (path: string, body?: unknown, cookie = "") =>
    server.fetch(`${origin}/api${path}`, {
      method: "POST",
      headers: { origin, "content-type": "application/json", cookie },
      body: body === undefined ? null : JSON.stringify(body),
    });
  const signedUp = await post("/auth/sign-up/email", { ...person, name: "" });
  const [cookie] = signedUp.headers.getSetCookie().map((written) => written.split(";")[0]);

  return {
    origin,
    tunnels: tunnels.tunnels,
    chromiumArguments: tunnels.chromiumArguments,
    async link({ url, token }: { url: string; token: string }) {
      const known = new Set(tunnels.hosts());
      const headers = { authorization: `Bearer ${token}` };
      const ask = async (method: string) =>
        accountLinkSchema.parse(
          await (await fetch(`${url}/api/account`, { method, headers })).json(),
        );
      const asked = await ask("POST");
      if (asked.status !== "waiting") throw new Error(`The link is ${asked.status}.`);
      await post(`/links/${asked.approveAt.split("/link/")[1]}/approve`, undefined, cookie);
      while ((await ask("GET")).status !== "linked") {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      await server.db.prepare("UPDATE computers SET linked_at = '2026-01-05T12:00:00.000Z'").run();
      const host = tunnels.hosts().find((each) => !known.has(each)) ?? "";
      const devicePort = devicePorts[seenByDevices.size];
      if (devicePort) seenByDevices.set(host, await tunnels.forDevice(host, devicePort));
      return {
        address: `https://${host}`,
        turn: (way: "on" | "off") => tunnels.turn(host, way),
      };
    },
    endVisits: () => server.db.prepare("DELETE FROM visits").run(),
    async stop() {
      site.stop();
      tunnels.stop();
      await server.dispose();
    },
  };
}
