import { expect, test, vi } from "vitest";
import { startPhoneClient, type PhoneConnection } from "./start-client.ts";

vi.mock("react-native", () => ({
  Platform: { OS: "android", constants: { Model: "Pixel 8", Release: "15" } },
}));
vi.mock("expo-crypto", () => ({ randomUUID: () => "00000000-0000-4000-8000-000000000001" }));
vi.mock("expo-linking", () => ({ createURL: (path: string) => `example://${path}` }));

const example = {
  name: "Example",
  version: "1.0.0",
  openToOldVersions: ["/api/devices/*"],
  connect: (server: string, phone: PhoneConnection) => ({ server, phone }),
};

test("connects to the product's server as this phone, and keeps data for later", () => {
  const started = startPhoneClient({ ...example, server: " https://example.test " });
  expect(started.client).toEqual({
    server: "https://example.test",
    phone: {
      fetch: started.versionGate?.fetch,
      appOrigin: "example://",
      userAgent: expect.stringContaining("Example"),
      newId: expect.any(Function),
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
  const { versionGate } = startPhoneClient({ ...example, server: "https://example.test" });
  const ask = (path: string) => versionGate!.fetch(`https://example.test${path}`);
  void ask("/api/notes");
  await versionGate!.whenRequired;
  void ask("/api/notes");
  const open = ["/api/auth/sign-out", "/api/auth/delete-user", "/api/devices/phone-1"];
  await Promise.all(open.map(ask));
  expect(sent).toEqual(["/api/notes", ...open]);
  vi.unstubAllGlobals();
});
