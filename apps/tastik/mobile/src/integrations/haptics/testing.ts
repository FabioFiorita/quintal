import { expect, test } from "vitest";
import type { Haptics } from "./haptics.ts";

interface Recorder {
  haptics: Haptics;
  read: () => readonly unknown[];
}

export function testHaptics(create: () => Recorder | Promise<Recorder>) {
  test("gives one light tap for each tick and each step", async () => {
    const { haptics, read } = await create();
    haptics.tap("tick");
    haptics.tap("step");
    haptics.tap("step");
    await expect.poll(read).toEqual(["light", "light", "light"]);
  });
}
