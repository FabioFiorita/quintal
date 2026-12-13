import { expect, test, vi } from "vitest";

const calendars = vi.hoisted(() => ({ zones: [] as (string | null)[] }));

vi.mock("expo-localization", () => ({
  getCalendars: () => calendars.zones.map((timeZone) => ({ timeZone })),
}));
vi.mock("react-native", () => ({
  Platform: { OS: "android", constants: { Model: "Pixel 8", Release: "15" } },
}));
vi.mock("expo-crypto", () => ({ randomUUID: () => crypto.randomUUID() }));
vi.mock("expo-linking", () => ({ createURL: (path: string) => `capshug://${path}` }));
vi.mock("@quintal/apple/mobile", () => ({
  appleSharedSession: vi.fn(() => ({ get: async () => null, set: async () => {} })),
}));

test("uses the phone's time zone for the account's clock", async () => {
  const { deviceTimeZone } = await import("./server.ts");
  calendars.zones = ["America/Sao_Paulo"];
  expect(deviceTimeZone()).toBe("America/Sao_Paulo");
});

test("refuses to guess a time zone the phone didn't report", async () => {
  const { deviceTimeZone } = await import("./server.ts");
  calendars.zones = [null];
  expect(() => deviceTimeZone()).toThrow("didn't report its time zone");
  calendars.zones = [];
  expect(() => deviceTimeZone()).toThrow("didn't report its time zone");
});

test("Preview reads its own keychain and App Group for sessions and old data", async () => {
  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_VARIANT", "preview");
  vi.resetModules();
  try {
    const { appleSharedSession } = await import("@quintal/apple/mobile");
    await import("./server.ts");
    const { oldCapshug4File } = await import("./features/import/find.ts");
    const appGroup = "group.com.fabiofiorita.capshug.preview";
    expect(appleSharedSession).toHaveBeenLastCalledWith({
      key: "capshug.session",
      appGroup,
      appId: "9QH8M89WF9.com.fabiofiorita.capshug.preview",
    });
    expect(oldCapshug4File.group).toBe(appGroup);
  } finally {
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});
