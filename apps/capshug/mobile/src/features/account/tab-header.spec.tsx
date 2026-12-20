import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import type { ReactNode } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import HistoryRoute from "../../app/(tabs)/(history)/history.tsx";
import MedicinesRoute from "../../app/(tabs)/(medicines)/medicines.tsx";
import ReportsRoute from "../../app/(tabs)/(reports)/reports.tsx";
import TodayRoute from "../../app/(tabs)/(today)/index.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const tabs: readonly [string, ReactNode][] = [
  ["Today", <TodayRoute />],
  ["Medicines", <MedicinesRoute />],
  ["History", <HistoryRoute />],
  ["Progress", <ReportsRoute />],
];

describe("Settings in every tab's header", () => {
  const { show } = useTestScreen();

  test.each(tabs)("%s opens Settings from the leading header button", async (_tab, route) => {
    await show(route);
    const account = page.getByRole("button", { name: "Settings", exact: true });
    await expect.element(account).toBeVisible();
    expect(account.elements()).toHaveLength(1);
    await account.click();
    expect(routerNavigations()).toEqual(["/account"]);
  });
});
