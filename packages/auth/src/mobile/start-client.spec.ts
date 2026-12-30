import { expect, test, vi } from "vitest";
import { memorySessionStore } from "../client/session-store.ts";
import { startPhoneClient, type PhoneServer } from "./start-client.ts";

vi.mock("react-native", () => ({
  Platform: { OS: "android", constants: { Model: "Pixel 8", Release: "15" } },
}));
vi.mock("expo-crypto", () => ({ randomUUID: () => "00000000-0000-4000-8000-000000000001" }));
vi.mock("expo-linking", () => ({ createURL: (path: string) => `example://${path}` }));

const example: PhoneServer<object, string> = {
  address: " https://example.test ",
  version: "1.0.0",
  openToOldVersions: ["/api/devices/*"],
  session: memorySessionStore(),
  connect: (address, phone, integrations) => ({ address, phone, integrations }),
};
const start = () => startPhoneClient("Example", "en", example, "integrations");

test("connects to the product's server as this phone, and keeps data for later", () => {
  const started = start();
  expect(started.client).toEqual({
    address: "https://example.test",
    integrations: "integrations",
    phone: {
      fetch: started.versionGate?.fetch,
      session: example.session,
      appOrigin: "example://",
      userAgent: expect.stringContaining("Example"),
      newId: expect.any(Function),
      language: "en",
    },
  });
  expect(started).toMatchObject({ server: "https://example.test", keepsData: true });
});

test("an app too old for the server can still sign out, delete the account and use the product's own paths", async () => {
  const sent: string[] = [];
  vi.stubGlobal("fetch", async (address: string) => {
    sent.push(new URL(address).pathname);
    return Response.json({ error: "app_update_required" }, { status: 426 });
  });
  const { versionGate } = start();
  const ask = (path: string) => versionGate!.fetch(`https://example.test${path}`);
  void ask("/api/notes");
  await versionGate!.whenRequired;
  void ask("/api/notes");
  const open = ["/api/auth/sign-out", "/api/auth/delete-user", "/api/devices/phone-1"];
  await Promise.all(open.map(ask));
  expect(sent).toEqual(["/api/notes", ...open]);
  vi.unstubAllGlobals();
});
