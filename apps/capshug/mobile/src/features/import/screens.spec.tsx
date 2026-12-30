import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import ImportRoute from "../../app/import.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { oldCapshugPhones, phoneWith } from "./fixtures.ts";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const imports = (entries: readonly { event: string }[]) =>
  entries.filter(({ event }) => event.startsWith("import_")).map(({ event }) => event);

afterEach(() => {
  forgetRouterNavigations();
});

describe("bringing the old app's medicines into the account", () => {
  const { show } = useTestScreen();

  test("IMP-1, IMP-2, ONB-4: the offer says what this phone holds, the same medicines arrive, and Continue asks once for notifications", async () => {
    const { client, analytics, notifications } = await show(<ImportRoute />, {
      oldApp: oldCapshugPhones.everyday,
    });
    await expect.element(page.getByText("Your medicines from before the update")).toBeVisible();
    await expect.element(page.getByText("Doses in history")).toBeVisible();
    await expect.element(page.getByText("9", { exact: true })).toBeVisible();

    await button("Bring them in").click();
    await expect.element(page.getByText("Your medicines are in")).toBeVisible();
    expect((await client.listMedicines()).map(({ name }) => name).sort()).toEqual([
      "Amoxicilina",
      "Ibuprofeno",
      "Insulina",
      "Losartana",
      "Vitamina D",
    ]);
    expect(await client.legacyImportReceipt()).toMatchObject({
      medicinesCount: 5,
      dosesCount: 9,
      refillsCount: 2,
      badgesCount: 2,
    });

    expect(notifications.permissionRequests()).toBe(0);
    await button("Continue").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    await expect.poll(() => notifications.permissionRequests()).toBe(1);
    expect(imports(analytics.read())).toEqual([
      "import_offered",
      "import_started",
      "import_completed",
    ]);
  });

  test("SUB-6: after the import, reminders are asked for first, then an old Pro buyer restores it", async () => {
    const { client, notifications, purchases } = await show(<ImportRoute />, {
      oldApp: oldCapshugPhones.everyday,
      before: (sandbox) => sandbox.lapse(),
    });
    purchases.storeHoldsPurchase();
    await button("Bring them in").click();
    await button("Continue").click();
    await expect.element(button("Restore purchases")).toBeVisible();
    await expect.poll(() => notifications.permissionRequests()).toBe(1);
    await button("Restore purchases").click();
    await expect.element(page.getByText("Your Pro is back")).toBeVisible();
    expect((await client.subscription()).active).toBe(true);
    await button("Continue").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect(notifications.permissionRequests()).toBe(1);
  });

  test.each([
    { medicines: 500, handedOver: true },
    { medicines: 501, handedOver: false },
  ])(
    "with $medicines old medicines, the old reminders are handed over: $handedOver",
    async ({ medicines, handedOver }) => {
      const { client, importDevice } = await show(<ImportRoute />, {
        oldApp: phoneWith(medicines),
      });
      await button("Bring them in").click();
      await expect.element(page.getByText("Your medicines are in")).toBeVisible();
      const session = await client.session();
      expect(await importDevice.afterImportRan(session!.account.id)).toBe(handedOver);
    },
  );
});
