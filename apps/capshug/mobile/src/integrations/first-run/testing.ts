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

  test("remembers once the AI notice has been acknowledged, apart from onboarding", async () => {
    const firstRun = create();
    await expect(firstRun.aiNoticeSeen()).resolves.toBe(false);
    await firstRun.markAiNoticeSeen();
    await expect(firstRun.aiNoticeSeen()).resolves.toBe(true);
    await expect(firstRun.onboarded()).resolves.toBe(false);
  });
}
