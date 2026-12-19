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
  recoveryPaths: ["/api/session"],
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

test("without a server, a development build uses its local client and keeps nothing", () => {
  const local = { server: "local", phone: {} as PhoneConnection };
  expect(startPhoneClient({ ...example, server: " ", development: () => local })).toEqual({
    client: local,
    server: null,
    keepsData: false,
  });
});

test("a release build without a server names the setting it needs", () => {
  expect(() => startPhoneClient({ ...example, server: undefined })).toThrow(
    "Set EXPO_PUBLIC_EXAMPLE_SERVER when building the Example app for release.",
  );
});
