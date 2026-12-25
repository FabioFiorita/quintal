import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import ImportRoute from "../../app/import.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { oldCapshugPhones, phoneWith, skippedMoveNothingYet } from "./fixtures.ts";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const imports = (entries: readonly { event: string }[]) =>
  entries.filter(({ event }) => event.startsWith("import_")).map(({ event }) => event);

afterEach(() => {
  forgetRouterNavigations();
});

describe("bringing the old app's medicines into the account", () => {
  const { show } = useTestScreen();

  test("IMP-1, IMP-2: the offer says what this phone holds, and the same medicines arrive", async () => {
    const { client, analytics } = await show(<ImportRoute />, {
      oldApp: oldCapshugPhones.everyday,
    });
    await expect.element(page.getByText("Your medicines from before the update")).toBeVisible();
    await expect.element(page.getByText("Doses in history")).toBeVisible();
    await expect.element(page.getByText("9", { exact: true })).toBeVisible();
    await expect
      .element(page.getByText("1 name, schedule or number will be changed to fit."))
      .toBeVisible();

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

    await button("Continue").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect(imports(analytics.read())).toEqual([
      "import_offered",
      "import_started",
      "import_completed",
    ]);
  });

  test("ONB-4: medicines that remind on a schedule ask for notifications once, when the person continues", async () => {
    const { notifications } = await show(<ImportRoute />, { oldApp: oldCapshugPhones.everyday });
    await button("Bring them in").click();
    await expect.element(page.getByText("Your medicines are in")).toBeVisible();
    expect(notifications.permissionRequests()).toBe(0);
    await button("Continue").click();
    await expect.poll(() => notifications.permissionRequests()).toBe(1);
    await expect(notifications.notifications.permission()).resolves.toBe("granted");
  });

  test("a send that fails changes nothing, and Try again brings the medicines in", async () => {
    const { client, analytics } = await show(<ImportRoute />, {
      oldApp: oldCapshugPhones.everyday,
    });
    client.failNext("importLegacyData", new TypeError("Network request failed"));
    await button("Bring them in").click();
    await expect.element(page.getByText("Your medicines didn't come in")).toBeVisible();
    expect(await client.listMedicines()).toEqual([]);
    expect(await client.legacyImportReceipt()).toBeNull();

    await button("Try again").click();
    await expect.element(page.getByText("Your medicines are in")).toBeVisible();
    expect(await client.listMedicines()).toHaveLength(5);
    expect(analytics.read().find(({ event }) => event === "import_failed")).toEqual({
      event: "import_failed",
      properties: { code: "unreachable" },
    });
  });

  test("IMP-1: Not now leaves the account as it is, and Account keeps a row to do it later", async () => {
    const { client } = await show(
      <>
        <ImportRoute />
        <AccountRoute />
      </>,
      { oldApp: oldCapshugPhones.everyday },
    );
    await button("Not now").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect(await client.listMedicines()).toEqual([]);
    expect(await client.legacyImportReceipt()).toBeNull();

    forgetRouterNavigations();
    await page.getByRole("button", { name: /Bring in your medicines/ }).click();
    expect(routerNavigations()).toEqual(["/import"]);
  });

  test("leaving medicines that can't come in yet keeps them offered for later", async () => {
    const { client, importDevice } = await show(<ImportRoute />, { oldApp: skippedMoveNothingYet });
    await button("Continue").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    const session = await client.session();
    expect(await importDevice.answer(session!.account.id)).toBe("not-now");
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
