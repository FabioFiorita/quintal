import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { createLocalOldAppData } from "@quintal/import/device/local";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import ImportRoute from "../../app/import.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { findOldCapshug } from "./find.ts";
import { asNeededPhone, oldCapshugPhones, phoneWith, skippedMoveNothingYet } from "./fixtures.ts";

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

  test.each([
    {
      locale: "en",
      before: [
        "10 names, schedules or numbers will be changed to fit.",
        "5 entries from your old history are incomplete, repeated or past Capshug's limits, so they won't be brought in.",
      ],
      bringIn: "Bring them in",
      done: "Your medicines are in",
      after: [
        "10 names, schedules or numbers were changed to fit.",
        "5 entries from your old history were incomplete, repeated or past Capshug's limits, so they weren't brought in.",
      ],
    },
    {
      locale: "pt-BR",
      before: [
        "10 nomes, horários ou números vão mudar para caber.",
        "5 registros do seu histórico antigo estão incompletos, repetidos ou além dos limites do Capshug, então não vão vir.",
      ],
      bringIn: "Trazer os remédios",
      done: "Seus remédios chegaram",
      after: [
        "10 nomes, horários ou números mudaram para caber.",
        "5 registros do seu histórico antigo estavam incompletos, repetidos ou além dos limites do Capshug, então não vieram.",
      ],
    },
  ] as const)(
    "IMP-2: in $locale, the offer says what will change or stay behind, and the result says what did",
    async ({ locale, before, bringIn, done, after }) => {
      await show(<ImportRoute />, { locale, oldApp: oldCapshugPhones.untidy });
      for (const note of before) await expect.element(page.getByText(note)).toBeVisible();
      await button(bringIn).click();
      await expect.element(page.getByText(done)).toBeVisible();
      for (const note of after) await expect.element(page.getByText(note)).toBeVisible();
      for (const note of before) await expect.element(page.getByText(note)).not.toBeInTheDocument();
    },
  );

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

  test("after a skipped move, import the current medicines and flag the ones still missing", async () => {
    const { client } = await show(<ImportRoute />, { oldApp: oldCapshugPhones.skippedMove });
    const later = page.getByText(
      "Some medicines couldn’t be imported. Check your schedule and add any that are missing.",
    );
    await expect.element(later).toBeVisible();
    await button("Bring them in").click();
    await expect.element(later).toBeVisible();
    expect(await client.legacyImportReceipt()).not.toBeNull();
    expect((await client.listMedicines()).length).toBeGreaterThan(0);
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

  test.each([
    { phone: "a skipped move with nothing current yet", oldApp: skippedMoveNothingYet },
    { phone: "an update from 4.x that never opened 5.x", oldApp: oldCapshugPhones.fourOnly },
  ])(
    "after $phone, the medicines wait in Settings too, nothing is counted and nothing is sent",
    async ({ oldApp }) => {
      const { client } = await show(
        <>
          <ImportRoute />
          <AccountRoute />
        </>,
        { oldApp },
      );
      await expect
        .element(page.getByText("Your medicines are safe on this device").first())
        .toBeVisible();
      await expect
        .element(page.getByText("This version can’t import these medicines yet."))
        .toBeVisible();
      await expect.element(page.getByText("Doses in history")).not.toBeInTheDocument();
      await expect.element(page.getByText("Bring them in")).not.toBeInTheDocument();
      expect(await client.legacyImportReceipt()).toBeNull();
    },
  );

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
