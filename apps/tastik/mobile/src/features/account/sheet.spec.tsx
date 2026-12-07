import {
  routerNavigations,
  routerReplacements,
  setRouterHistory,
} from "@quintal/mobile-testing/expo-router";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { KeepFirstScreenUnder, useSheets } from "../../ui/index.ts";

function SheetHeader() {
  const { sheet } = useSheets({ closeLabel: "Close" });
  return sheet("Account").headerLeft?.({ canGoBack: false }) ?? null;
}

describe("Account as a sheet", () => {
  const { show } = useTestScreen();

  test("Close goes back to the screen under the sheet", async () => {
    setRouterHistory({ canGoBack: true });
    await show(<SheetHeader />);
    await page.getByRole("button", { name: "Close" }).click();
    expect(routerNavigations()).toEqual(["back"]);
  });

  test("Close with nothing under the sheet opens the first screen instead of doing nothing", async () => {
    setRouterHistory({ canGoBack: false });
    await show(<SheetHeader />);
    await page.getByRole("button", { name: "Close" }).click();
    expect(routerReplacements()).toEqual(["/"]);
  });

  test("when the screen under Account goes away, the new first screen is put back under it", async () => {
    setRouterHistory({ canGoBack: false, pathname: "/account" });
    await show(<KeepFirstScreenUnder sheets={["/account"]} firstScreen="/welcome" />);
    await expect.poll(() => routerReplacements()).toEqual(["/welcome"]);
    expect(routerNavigations()).toEqual(["/welcome", "/account"]);
  });

  test("Account's own pages and other screens are left alone", async () => {
    setRouterHistory({ canGoBack: false, pathname: "/" });
    await show(<KeepFirstScreenUnder sheets={["/account"]} firstScreen="/" />);
    setRouterHistory({ canGoBack: true, pathname: "/account/two-step" });
    await show(<KeepFirstScreenUnder sheets={["/account"]} firstScreen="/" />);
    expect(routerNavigations()).toEqual([]);
  });
});
