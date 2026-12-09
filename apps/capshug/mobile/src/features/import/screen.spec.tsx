import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { createLocalOldAppData } from "@quintal/import/device/local";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import ImportRoute from "../../app/import.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { findOldCapshug } from "./find.ts";
import { asNeededPhone, oldCapshugPhones, skippedMoveNothingYet } from "./fixtures.ts";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const imports = (entries: readonly { event: string }[]) =>
  entries.filter(({ event }) => event.startsWith("import_")).map(({ event }) => event);
const oldReminders = [
  "itsmedtime.7a2d9b5f-3b9c-4b68-8e1d-2a3f4e5d6c7b",
  "6f1c8a4e-2a8b-4a57-9d0c-1f2e3d4c5b6a-next-reminder",
];

afterEach(() => {
  forgetRouterNavigations();
});

describe("bringing the old app's medicines into the account", () => {
  const { show } = useTestScreen();

  test("IMP-1, IMP-2, REM-17: the offer says what this phone holds, the same medicines arrive, and the old reminders stop", async () => {
    const { client, analytics, notifications } = await show(<ImportRoute />, {
      oldApp: oldCapshugPhones.everyday,
    });
    notifications.leftByOldApp(oldReminders);
    await expect.element(page.getByText("Your medicines from before the update")).toBeVisible();
    await expect.element(page.getByText("Doses in history")).toBeVisible();
    await expect.element(page.getByText("9", { exact: true })).toBeVisible();
    await expect
      .element(page.getByText("1 name, schedule or number was changed to fit."))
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
    expect(notifications.scheduled()).toEqual([]);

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

  test("ONB-4: medicines taken only as needed ask nothing", async () => {
    const { notifications } = await show(<ImportRoute />, { oldApp: asNeededPhone });
    await button("Bring them in").click();
    await expect.element(page.getByText("Your medicines are in")).toBeVisible();
    await button("Continue").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect(notifications.permissionRequests()).toBe(0);
  });

  test("ONB-4: notifications already answered are not asked again", async () => {
    const { notifications } = await show(<ImportRoute />, {
      oldApp: oldCapshugPhones.everyday,
      notifications: { permission: "denied" },
    });
    await button("Bring them in").click();
    await expect.element(page.getByText("Your medicines are in")).toBeVisible();
    await button("Continue").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect(notifications.permissionRequests()).toBe(0);
  });

  test("IMP-2: rows that had to change are counted before and after sending", async () => {
    await show(<ImportRoute />, { oldApp: oldCapshugPhones.untidy });
    const adjusted = "10 names, schedules or numbers were changed to fit.";
    await expect.element(page.getByText(adjusted)).toBeVisible();
    await button("Bring them in").click();
    await expect.element(page.getByText("Your medicines are in")).toBeVisible();
    await expect.element(page.getByText(adjusted)).toBeVisible();
  });

  test("a send that fails changes nothing and keeps the old reminders, and Try again brings the medicines in", async () => {
    const { client, analytics, notifications } = await show(<ImportRoute />, {
      oldApp: oldCapshugPhones.everyday,
    });
    notifications.leftByOldApp(oldReminders);
    client.failNext("importLegacyData", new TypeError("Network request failed"));
    await button("Bring them in").click();
    await expect.element(page.getByText("Your medicines didn't come in")).toBeVisible();
    expect(await client.listMedicines()).toEqual([]);
    expect(await client.legacyImportReceipt()).toBeNull();
    expect(notifications.scheduled()).toEqual(oldReminders);

    await button("Try again").click();
    await expect.element(page.getByText("Your medicines are in")).toBeVisible();
    expect(await client.listMedicines()).toHaveLength(5);
    expect(notifications.scheduled()).toEqual([]);
    expect(analytics.read().find(({ event }) => event === "import_failed")).toEqual({
      event: "import_failed",
      properties: { code: "unreachable" },
    });
  });

  test("IMP-1: Not now leaves the account and the old reminders as they are, and Account keeps a row to do it later", async () => {
    const { client, notifications } = await show(
      <>
        <ImportRoute />
        <AccountRoute />
      </>,
      { oldApp: oldCapshugPhones.everyday },
    );
    notifications.leftByOldApp(oldReminders);
    await button("Not now").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect(await client.listMedicines()).toEqual([]);
    expect(await client.legacyImportReceipt()).toBeNull();
    expect(notifications.scheduled()).toEqual(oldReminders);

    forgetRouterNavigations();
    await page.getByRole("button", { name: /Bring in your medicines/ }).click();
    expect(routerNavigations()).toEqual(["/import"]);
  });

  test("an account that already brought its medicines in shows that import, and adds nothing", async () => {
    const { client } = await show(<ImportRoute />, {
      oldApp: oldCapshugPhones.everyday,
      before: async (local) => {
        const iPad = await findOldCapshug(createLocalOldAppData(oldCapshugPhones.untidy).data, {
          now: new Date("2026-12-07T10:00:00.000Z"),
          timeZone: "America/Sao_Paulo",
          currency: "BRL",
          unnamed: "Unnamed medicine",
          newId: () => crypto.randomUUID(),
        });
        if (iPad.kind !== "ready") throw new Error("The untidy phone should be ready to import.");
        await local.importLegacyData(iPad.payload);
      },
    });
    const before = (await client.listMedicines()).length;
    await expect.element(page.getByText("Your medicines are already in")).toBeVisible();
    await expect.element(page.getByText("Bring them in")).not.toBeInTheDocument();
    expect(await client.listMedicines()).toHaveLength(before);
  });

  test("after a skipped move, the current medicines come in now and the older ones are said to come later", async () => {
    const { client } = await show(<ImportRoute />, { oldApp: oldCapshugPhones.skippedMove });
    const later = page.getByText(
      "Older medicines that haven't been moved yet come in with a coming update.",
    );
    await expect.element(later).toBeVisible();
    await button("Bring them in").click();
    await expect.element(later).toBeVisible();
    expect(await client.legacyImportReceipt()).not.toBeNull();
    expect((await client.listMedicines()).length).toBeGreaterThan(0);
  });

  test("after a skipped move with nothing current yet, the medicines wait and nothing is sent", async () => {
    const { client } = await show(
      <>
        <ImportRoute />
        <AccountRoute />
      </>,
      { oldApp: skippedMoveNothingYet },
    );
    await expect
      .element(page.getByText("Your medicines are safe on this device").first())
      .toBeVisible();
    await expect.element(page.getByText("Bring them in")).not.toBeInTheDocument();
    expect(await client.legacyImportReceipt()).toBeNull();
  });

  test("in Brazilian Portuguese", async () => {
    await show(<ImportRoute />, { oldApp: oldCapshugPhones.everyday, locale: "pt-BR" });
    await expect.element(page.getByText("Seus remédios de antes da atualização")).toBeVisible();
    await button("Trazer os remédios").click();
    await expect.element(page.getByText("Seus remédios chegaram")).toBeVisible();
  });

  test("a phone without the old app shows nothing about it in Settings", async () => {
    await show(<AccountRoute />);
    await expect.element(page.getByText("Archived medicines")).toBeVisible();
    await expect.element(page.getByText("Bring in your medicines")).not.toBeInTheDocument();
    await expect.element(page.getByText("Medicines brought in")).not.toBeInTheDocument();
  });

  test.each([
    { days: 29, shown: true },
    { days: 31, shown: false },
  ])(
    "IMP-2: Settings says the medicines were brought in for 30 days, here $days days later",
    async ({ days, shown }) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-11-01T12:00:00.000Z"));
      try {
        await show(<AccountRoute />, {
          oldApp: oldCapshugPhones.everyday,
          before: async (local) => {
            const found = await findOldCapshug(
              createLocalOldAppData(oldCapshugPhones.everyday).data,
              {
                now: new Date("2026-11-01T12:00:00.000Z"),
                timeZone: "America/Sao_Paulo",
                currency: "BRL",
                unnamed: "Unnamed medicine",
                newId: () => crypto.randomUUID(),
              },
            );
            if (found.kind !== "ready") throw new Error("The everyday phone should be ready.");
            await local.importLegacyData(found.payload);
            vi.setSystemTime(new Date(Date.parse("2026-11-01T12:00:00.000Z") + days * 86_400_000));
          },
        });
        await expect.element(page.getByText("Archived medicines")).toBeVisible();
        const row = page.getByText("Medicines brought in");
        if (shown) await expect.element(row).toBeVisible();
        else await expect.element(row).not.toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    },
  );
});

describe("what the check for old data found", () => {
  const { show } = useTestScreen();

  test("is reported once for the account on this phone, with fixed codes, however many screens look", async () => {
    const { analytics } = await show(
      <>
        <ImportRoute />
        <AccountRoute />
      </>,
      { oldApp: oldCapshugPhones.none },
    );
    const checks = () => analytics.readAll().filter(({ event }) => event === "import_checked");
    await expect.poll(checks).toEqual([
      {
        event: "import_checked",
        properties: {
          result: "no_file",
          current_store: "missing",
          older_store: "none",
          stores: "not_read",
        },
      },
    ]);
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect(checks()).toHaveLength(1);
  });
});
