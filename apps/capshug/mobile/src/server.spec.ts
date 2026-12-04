import { expect, test, vi } from "vitest";

const calendars = vi.hoisted(() => ({ zones: [] as (string | null)[] }));

vi.mock("expo-localization", () => ({
  getCalendars: () => calendars.zones.map((timeZone) => ({ timeZone })),
}));
vi.mock("expo-crypto", () => ({ randomUUID: () => crypto.randomUUID() }));
vi.mock("expo-linking", () => ({ createURL: (path: string) => `capshug://${path}` }));
vi.mock("expo-secure-store", () => ({
  getItemAsync: async () => null,
  setItemAsync: async () => {},
  deleteItemAsync: async () => {},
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
