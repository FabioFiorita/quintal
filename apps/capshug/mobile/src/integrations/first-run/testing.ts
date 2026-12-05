import { expect, test } from "vitest";
import type { FirstRun } from "./first-run.ts";

export function testFirstRun(create: () => FirstRun) {
  test("remembers once onboarding has been shown", async () => {
    const firstRun = create();
    await expect(firstRun.onboarded()).resolves.toBe(false);
    await firstRun.markOnboarded();
    await firstRun.markOnboarded();
    await expect(firstRun.onboarded()).resolves.toBe(true);
  });

  test("forgets onboarding, so the device shows it again", async () => {
    const firstRun = create();
    await firstRun.markOnboarded();
    await firstRun.forget();
    await expect(firstRun.onboarded()).resolves.toBe(false);
  });
}
