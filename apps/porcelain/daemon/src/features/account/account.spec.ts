import { statSync } from "node:fs";
import { join } from "node:path";
import type { CloudErrorCode } from "@porcelain/contracts";
import { expect, onTestFinished, test, vi } from "vitest";
import { temporaryFolder } from "../../testing.ts";
import { createAccount } from "./account.ts";
import { cloudAt } from "./cloud.ts";
import { linkFile } from "./link-file.ts";

const origin = "https://account.example.com";
const [code, linkSecret, computerSecret] = ["c", "l", "s"].map((letter) => letter.repeat(43));
const visitId = "5b0c1e0a-7a55-4c0e-9d0e-0a4f3a1c2b3d";
const linked = {
  computerId: "0f7e8d3c-1b2a-4c5d-8e9f-a0b1c2d3e4f5",
  secret: computerSecret,
  host: "porcelain-made-up.example.com",
  tunnelToken: "tunnel",
  email: "ana@example.com",
};

function world(folder = temporaryFolder()) {
  const cloud = { approved: false, removed: false, isDown: false, visits: new Set<string>() };
  const tunnels = { open: 0, doors: 0, end: () => {} };
  const asked: string[] = [];
  const refuse = (error: CloudErrorCode, status: number) => Response.json({ error }, { status });

  function answer(route: string, bearer: string | null) {
    if (route === "POST /api/links") {
      const expiresAt = "2099-01-01T00:00:00.000Z";
      return Response.json({ code, secret: linkSecret, expiresAt });
    }
    if (route === "POST /api/links/collect") {
      if (bearer !== `Bearer ${linkSecret}`) return refuse("not_found", 404);
      return Response.json(
        cloud.approved ? { status: "linked", ...linked } : { status: "waiting" },
      );
    }
    if (cloud.removed || bearer !== `Bearer ${computerSecret}`) return refuse("not_linked", 401);
    if (route === "DELETE /api/computer") {
      cloud.removed = true;
      return new Response(null, { status: 204 });
    }
    if (route === "GET /api/computer") return Response.json({ email: linked.email });
    const isOpen = cloud.visits.has(route.split("/").at(-1) ?? "");
    return isOpen ? new Response(null, { status: 204 }) : refuse("not_found", 404);
  }

  const account = createAccount({
    origin,
    machine: { name: "Studio" },
    now: () => "2026-01-05T12:00:00.000Z",
    file: linkFile(join(folder, "account.json")),
    cloudAt: (at) =>
      cloudAt(at, async (input, init) => {
        const { method, url, headers } = new Request(input, init);
        const route = `${method} ${new URL(url).pathname}`;
        asked.push(route);
        if (cloud.isDown) throw new TypeError("fetch failed");
        return answer(route, headers.get("authorization"));
      }),
    tunnels: {
      requireInstalled: async () => {},
      open(_link, _port, onExit) {
        tunnels.open += 1;
        tunnels.end = onExit;
        return { stop: () => void (tunnels.open -= 1) };
      },
    },
    async openDoor() {
      tunnels.doors += 1;
      return { port: 1, close: () => void (tunnels.doors -= 1) };
    },
    pauses: { collect: 5, reopen: 5, confirm: 10_000 },
  });
  onTestFinished(() => account.close());
  return { folder, cloud, tunnels, asked, account };
}

async function linkedWorld() {
  const made = world();
  await made.account.link();
  made.cloud.approved = true;
  await vi.waitFor(() => expect(made.tunnels.open).toBe(1));
  return made;
}

test("linking waits for the person, then opens the tunnel and keeps the link", async () => {
  const { account, cloud, tunnels, folder } = world();
  const asked = await account.link();
  expect(asked).toMatchObject({ status: "waiting", approveAt: `${origin}/link#code=${code}` });
  expect(JSON.stringify(asked)).not.toContain(linkSecret);
  expect(tunnels).toMatchObject({ open: 0, doors: 0 });
  cloud.approved = true;
  await vi.waitFor(() => expect(tunnels).toMatchObject({ open: 1, doors: 1 }));
  expect(await account.state()).toEqual({
    status: "linked",
    email: linked.email,
    openAt: origin,
  });
  expect(statSync(join(folder, "account.json")).mode & 0o777).toBe(0o600);
  await expect(account.link()).rejects.toMatchObject({ code: "already_linked" });

  account.close();
  const restarted = world(folder);
  await restarted.account.resume();
  expect(restarted.tunnels).toMatchObject({ open: 1, doors: 1 });
});

test("a computer removed from the account closes its door at the next question", async () => {
  const { account, cloud, tunnels, folder } = await linkedWorld();
  cloud.visits.add(visitId);
  expect(await account.isVisitOpen(visitId)).toBe(true);
  cloud.removed = true;
  expect(await account.isVisitOpen(visitId)).toBe(false);
  expect(tunnels).toMatchObject({ open: 0, doors: 0 });
  expect(await account.state()).toEqual({ status: "off" });
  expect(linkFile(join(folder, "account.json")).read()).toBeUndefined();
});

test("an account server that doesn't answer opens nothing and forgets nothing", async () => {
  const { account, cloud } = await linkedWorld();
  cloud.visits.add(visitId);
  cloud.isDown = true;
  await expect(account.isVisitOpen(visitId)).rejects.toMatchObject({ code: "account_unreachable" });
  expect(await account.state()).toMatchObject({ status: "linked" });
  cloud.isDown = false;
  expect(await account.isVisitOpen(visitId)).toBe(true);
});

test("a tunnel that ends opens again", async () => {
  const { tunnels, asked } = await linkedWorld();
  tunnels.open = 0;
  asked.length = 0;
  tunnels.end();
  await vi.waitFor(() => expect(tunnels.open).toBe(1));
  expect(asked).toContain("GET /api/computer");
});

test("unlinking here closes the door even when the account server is down", async () => {
  const { account, cloud, tunnels } = await linkedWorld();
  cloud.isDown = true;
  await expect(account.unlink()).rejects.toMatchObject({ code: "account_unreachable" });
  expect(tunnels).toMatchObject({ open: 0, doors: 0 });
  expect(await account.isVisitOpen(visitId)).toBe(false);
});
