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
  ["Reports", <ReportsRoute />],
];

const headerButtons = () =>
  page
    .getByRole("button")
    .elements()
    .map((element) => element.getAttribute("aria-label"));

describe("Account in every tab's header", () => {
  const { show } = useTestScreen();

  test.each(tabs)("%s opens Account from the leading header button", async (_tab, route) => {
    await show(route);
    const account = page.getByRole("button", { name: "Account", exact: true });
    await expect.element(account).toBeVisible();
    expect(account.elements()).toHaveLength(1);
    await account.click();
    expect(routerNavigations()).toEqual(["/account"]);
  });

  test("Medicines keeps Add on the trailing side, after Account", async () => {
    await show(<MedicinesRoute />);
    await expect.element(page.getByRole("button", { name: "Add medicine" }).first()).toBeVisible();
    expect(headerButtons().slice(0, 2)).toEqual(["Account", "Add medicine"]);
  });

  test("in Portuguese, the button reads Conta", async () => {
    await show(<ReportsRoute />, { locale: "pt-BR" });
    await expect.element(page.getByRole("button", { name: "Conta", exact: true })).toBeVisible();
  });
});
