import { createSampleClient } from "@porcelain/client/sample";
import { translator } from "@porcelain/i18n";
import { beforeEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import HomeRoute from "../../app/index.tsx";
import SettingsRoute from "../../app/settings.tsx";
import SignInRoute from "../../app/sign-in.tsx";
import { connection, session } from "../../kept.ts";
import { forgetMachine } from "../../machine.ts";
import { useTestScreen } from "../../testing/screen.tsx";

const { show } = useTestScreen();
const account = "https://account.example.com";
const studio = { id: "0f7e8d3c-1b2a-4c5d-8e9f-a0b1c2d3e4f5", name: "Studio" };
const kitchen = { id: "5b0c1e0a-7a55-4c0e-9d0e-0a4f3a1c2b3d", name: "Kitchen laptop" };
const linkedAt = "2026-01-05T12:00:00.000Z";

beforeEach(async () => {
  await Promise.all([session.forget(), forgetMachine()]);
});

function startAccount(...computers: { id: string; name: string; online: boolean }[]) {
  const server = { signedIn: true };
  const user = { id: "ana", email: "ana@example.com", name: "", emailVerified: false };
  const sample = createSampleClient(translator("en"), account);
  const host = (id: string) => `https://${id}.example.com`;
  const refuse = (error: string) => Response.json({ error }, { status: 401 });

  vi.stubGlobal("fetch", async (url: string, { headers }: RequestInit) => {
    const sent = new Headers(headers);
    const { origin, pathname } = new URL(url);
    if (origin !== account) {
      const isOn = computers.some(({ id, online }) => online && host(id) === origin);
      if (!isOn) return new Response("error code: 1033", { status: 530 });
      if (pathname !== "/api/visit") {
        return Response.json({ ...(await sample.machine()), id: crypto.randomUUID() });
      }
      const entered = new Response(null, { status: 204 });
      return Object.defineProperty(entered, "headers", {
        value: { get: () => "__Host-porcelain_visit=made-up; Secure" },
      });
    }
    if (pathname === "/api/auth/sign-in/email") {
      return Response.json({ user }, { headers: { "set-auth-token": "made-up" } });
    }
    if (!server.signedIn || sent.get("authorization") !== "Bearer made-up") {
      return refuse("not_signed_in");
    }
    if (pathname === "/api/auth/get-session") return Response.json({ user });
    if (pathname === "/api/auth/sign-out") return Response.json({ success: true });
    if (pathname === "/api/computers") {
      return Response.json({ computers: computers.map((each) => ({ ...each, linkedAt })) });
    }
    const id = pathname.split("/")[3] ?? "";
    return Response.json({ address: `${host(id)}/#code=${"c".repeat(43)}` });
  });
  return server;
}

async function signIn() {
  show(<SignInRoute />);
  await page.getByLabelText("Email").fill("ana@example.com");
  await page.getByLabelText("Password").fill("correct horse battery");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect.poll(session.current).toBe("made-up");
}

test("signing in opens the only computer, and an ended session asks for the sign-in only", async () => {
  const server = startAccount({ ...studio, online: true });
  await signIn();
  show(<HomeRoute />);
  await expect.element(page.getByText("Corner Teahouse")).toBeVisible();
  const kept = connection.current();
  expect(kept).toEqual({ address: `https://${studio.id}.example.com`, computerId: studio.id });

  server.signedIn = false;
  show(<SettingsRoute />);
  await expect.poll(session.current).toBeNull();
  show(<HomeRoute />);
  await expect.element(page.getByText(/^You were signed out/)).toBeVisible();
  expect(connection.current()).toEqual(kept);
});

test("several computers are a list, one that is off says so, and signing out forgets them", async () => {
  startAccount({ ...studio, online: false }, { ...kitchen, online: true });
  await signIn();
  show(<HomeRoute />);
  await page.getByRole("button", { name: "Open Studio" }).click();
  await expect.element(page.getByText(/^Your machine isn't answering/)).toBeVisible();
  await page.getByRole("button", { name: "Open Kitchen laptop" }).click();
  await expect.element(page.getByText("Corner Teahouse")).toBeVisible();
  show(<SettingsRoute />);
  await expect.element(page.getByText("Signed in as ana@example.com")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect.poll(connection.current).toBeNull();
  expect(session.current()).toBeNull();
});
