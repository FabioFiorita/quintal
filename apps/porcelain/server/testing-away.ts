import { accountLinkSchema, type LinkedComputer } from "@porcelain/contracts";
import { sandboxPassword } from "@quintal/api/sandbox/address";
import { localSite } from "../../../tooling/verify/local-sites.ts";
import { testPeople } from "./testing-people.ts";
import { pretendCloudflare, testApp } from "./testing.ts";

export const person = { email: "you@example.com", password: sandboxPassword };

const noPage = async () => new Response(null, { status: 404 });

export async function startAway({
  pages = noPage,
  port,
}: { pages?: (request: Request) => Promise<Response>; port?: number } = {}) {
  const site = await localSite(port);
  const { origin } = site;
  const cloudflare = pretendCloudflare();
  const ports = new Map<string, number>();
  const off = new Set<string>();
  const isUp = (host: string) => ports.has(host) && !off.has(host);
  const server = await testApp(origin, cloudflare.hosting, async (asked, init) => {
    const { host, pathname, search } = new URL(new Request(asked).url);
    if (!isUp(host)) return new Response("error code: 1033", { status: 530 });
    return fetch(`http://127.0.0.1:${ports.get(host)}${pathname}${search}`, init);
  });
  site.answer((request) => {
    cloudflare.online.clear();
    for (const { tunnelId, host } of cloudflare.tunnels.values()) {
      if (isUp(host)) cloudflare.online.add(tunnelId);
    }
    const isServer = /^\/(?:api\/|reset-password)/.test(new URL(request.url).pathname);
    return isServer ? server.fetch(request) : pages(request);
  });
  const { signUp } = testPeople(origin, (...asked) => server.fetch(...asked), server.confirmEmail);
  const ana = await signUp(person.email);

  return {
    origin,
    server,
    ana,
    tunnels: {
      requireInstalled: async () => {},
      open({ host }: Pick<LinkedComputer, "host">, door: number) {
        ports.set(host, door);
        return { stop: () => void ports.delete(host) };
      },
    },
    turn: (way: "on" | "off") => {
      for (const host of ports.keys()) {
        if (way === "off") off.add(host);
        else off.delete(host);
      }
    },
    async link({ url, token }: { url: string; token: string }) {
      const headers = { authorization: `Bearer ${token}` };
      const ask = async (method: string) => {
        const answered = await fetch(`${url}/api/account`, { method, headers });
        return accountLinkSchema.parse(await answered.json());
      };
      const asked = await ask("POST");
      if (asked.status !== "waiting") throw new Error(`The link is ${asked.status}.`);
      await ana("POST", `/links/${asked.approveAt.split("/link/")[1]}/approve`);
      while ((await ask("GET")).status !== "linked") {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    },
    async stop() {
      site.stop();
      await server.dispose();
    },
  };
}
