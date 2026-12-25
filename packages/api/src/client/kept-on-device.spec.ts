import { expect, test } from "vitest";
import { keptOnDevice, type DeviceStorage } from "./kept-on-device.ts";
import { memoryStorage } from "./local.ts";

const theme = (storage: DeviceStorage) =>
  keptOnDevice<"light" | "dark", "system">(storage, "theme", {
    start: "system",
    read: (saved) => (saved === "light" || saved === "dark" ? saved : undefined),
  });

test("tells screens what is kept once it is read, and at once after each change", async () => {
  const storage = memoryStorage();
  await theme(storage).save("dark");
  const kept = theme(storage);
  const seen: unknown[] = [];
  const stop = kept.subscribe(() => seen.push(kept.current()));
  expect(kept.current()).toBeUndefined();
  expect(await kept.saved()).toBe("dark");
  void kept.save("light");
  expect(kept.current()).toBe("light");
  await kept.forget();
  stop();
  await kept.save("dark");
  expect(seen).toEqual(["dark", "light", "system"]);
  expect(await theme(storage).saved()).toBe("dark");
});

test("a change made while the kept value is still being read wins", async () => {
  const kept = theme({ ...memoryStorage(), getItem: async () => '"dark"' });
  const reading = kept.saved();
  await kept.forget();
  expect(await reading).toBe("system");
  expect(kept.current()).toBe("system");
});

test.each([
  ["text that isn't what it wrote", () => "not JSON"],
  ["a value it no longer knows", () => '"sepia"'],
  ["a device that can't read", () => Promise.reject(new Error("storage unavailable"))],
])("starts over with %s", async (_, getItem) => {
  expect(await theme({ ...memoryStorage(), getItem }).saved()).toBe("system");
});

test("keeps the change on screen when the device can't save it", async () => {
  const full = () => Promise.reject(new Error("storage full"));
  const kept = theme({ getItem: () => null, setItem: full, removeItem: full });
  await kept.save("dark");
  expect(kept.current()).toBe("dark");
  await kept.forget();
  expect(kept.current()).toBe("system");
});
