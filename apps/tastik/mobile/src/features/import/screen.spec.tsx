import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import ImportRoute from "../../app/import.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { createLocalOldAppData } from "@quintal/import/device/local";
import { findOldTastik } from "./find.ts";
import { oldTastikPhones, skippedMoveNothingYet } from "./fixtures.ts";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const imports = (entries: readonly { event: string }[]) =>
  entries.filter(({ event }) => event.startsWith("import_")).map(({ event }) => event);

afterEach(() => {
  forgetRouterNavigations();
});

describe("bringing Tastik 4's lists into the account", () => {
  const { show } = useTestScreen();

  test("IMP-1, IMP-2: the offer says what this phone holds, and the same lists arrive in the account", async () => {
    const { client, analytics } = await show(<ImportRoute />, { oldApp: oldTastikPhones.everyday });
    await expect.element(page.getByText("Your lists from before the update")).toBeVisible();
    await expect.element(page.getByText("6", { exact: true })).toBeVisible();
    await expect.element(page.getByText("12", { exact: true })).toBeVisible();
    await expect.element(page.getByText("3", { exact: true })).toBeVisible();
    await expect
      .element(
        page.getByText(
          "Lists shared with you aren't included. Ask the owners for new invitations.",
        ),
      )
      .toBeVisible();

    await button("Bring them in").click();
    await expect.element(page.getByText("Your lists are in")).toBeVisible();
    const lists = await client.listLists();
    expect(lists.map((list) => list.name).sort()).toEqual([
      "Groceries",
      "Kitchen redo",
      "Lisbon trip costs",
      "Old ideas",
      "Weekend",
      "Welcome to Tastik",
    ]);
    expect(await client.v4ImportReceipt()).toMatchObject({
      listsCount: 6,
      itemsCount: 12,
      tagsCount: 3,
    });

    await button("Continue").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect(imports(analytics.read())).toEqual([
      "import_offered",
      "import_started",
      "import_completed",
    ]);
  });

  test("IMP-2: rows that had to change are counted before and after sending", async () => {
    await show(<ImportRoute />, { oldApp: oldTastikPhones.untidy });
    const adjusted = "12 names, notes or numbers were changed to fit.";
    await expect.element(page.getByText(adjusted)).toBeVisible();
    await button("Bring them in").click();
    await expect.element(page.getByText("Your lists are in")).toBeVisible();
    await expect.element(page.getByText(adjusted)).toBeVisible();
  });

  test("a send that fails changes nothing, and Try again brings the lists in", async () => {
    const { client, analytics } = await show(<ImportRoute />, {
      oldApp: oldTastikPhones.everyday,
    });
    client.failNext("importV4Data", new TypeError("Network request failed"));
    await button("Bring them in").click();
    await expect.element(page.getByText("Your lists didn't come in")).toBeVisible();
    expect(await client.listLists()).toEqual([]);
    expect(await client.v4ImportReceipt()).toBeNull();

    await button("Try again").click();
    await expect.element(page.getByText("Your lists are in")).toBeVisible();
    expect(await client.listLists()).toHaveLength(6);
    expect(analytics.read().find(({ event }) => event === "import_failed")).toEqual({
      event: "import_failed",
      properties: { code: "unreachable" },
    });
  });

  test("IMP-1: Not now leaves the account as it is, and Settings keeps a row to do it later", async () => {
    const { client } = await show(
      <>
        <ImportRoute />
        <AccountRoute />
      </>,
      { oldApp: oldTastikPhones.everyday },
    );
    await button("Not now").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect(await client.listLists()).toEqual([]);
    expect(await client.v4ImportReceipt()).toBeNull();

    forgetRouterNavigations();
    await page.getByRole("button", { name: /Bring in your lists/ }).click();
    expect(routerNavigations()).toEqual(["/import"]);
  });

  test("an account that already brought its lists in shows that import, and adds nothing", async () => {
    const { client } = await show(<ImportRoute />, {
      oldApp: oldTastikPhones.everyday,
      before: async (local) => {
        const iPad = await findOldTastik(createLocalOldAppData(oldTastikPhones.untidy).data, {
          now: new Date("2026-12-07T10:00:00.000Z"),
          untitled: { list: "Untitled list", item: "Untitled item" },
        });
        if (iPad.kind !== "ready") throw new Error("The untidy phone should be ready to import.");
        await local.importV4Data(iPad.payload);
      },
    });
    const before = (await client.listLists()).length;
    await expect.element(page.getByText("Your lists are already in")).toBeVisible();
    await expect.element(page.getByText("Bring them in")).not.toBeInTheDocument();
    expect(await client.listLists()).toHaveLength(before);
  });

  test("after a skipped move, the current lists come in now and the older ones stay on the device", async () => {
    const { client } = await show(<ImportRoute />, { oldApp: oldTastikPhones.skippedMove });
    const later = page.getByText("This version of Tastik can't import your older lists.");
    await expect.element(later).toBeVisible();
    await button("Bring them in").click();
    await expect.element(later).toBeVisible();
    expect(await client.v4ImportReceipt()).not.toBeNull();
    expect((await client.listLists()).length).toBeGreaterThan(0);
  });

  test("after a skipped move with nothing current yet, the lists wait and nothing is sent", async () => {
    const { client } = await show(
      <>
        <ImportRoute />
        <AccountRoute />
      </>,
      { oldApp: skippedMoveNothingYet },
    );
    await expect.element(page.getByText("Your lists are on this device").first()).toBeVisible();
    await expect.element(page.getByText("Bring them in")).not.toBeInTheDocument();
    expect(await client.v4ImportReceipt()).toBeNull();
  });

  test("in Brazilian Portuguese", async () => {
    await show(<ImportRoute />, { oldApp: oldTastikPhones.everyday, locale: "pt-BR" });
    await expect.element(page.getByText("Suas listas de antes da atualização")).toBeVisible();
    await expect
      .element(
        page.getByText(
          "As listas compartilhadas com você ficam de fora. Peça novos convites a quem criou as listas.",
        ),
      )
      .toBeVisible();
    await button("Trazer as listas").click();
    await expect.element(page.getByText("Suas listas chegaram")).toBeVisible();
  });

  test("a phone without Tastik 4 shows nothing about it in Settings", async () => {
    await show(<AccountRoute />);
    await expect.element(page.getByText("Assistants", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Bring in your lists")).not.toBeInTheDocument();
    await expect.element(page.getByText("Lists brought in")).not.toBeInTheDocument();
  });

  test.each([
    { days: 29, shown: true },
    { days: 31, shown: false },
  ])(
    "IMP-2: Settings says the lists were brought in for 30 days, here $days days later",
    async ({ days, shown }) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-11-01T12:00:00.000Z"));
      try {
        await show(<AccountRoute />, {
          oldApp: oldTastikPhones.everyday,
          before: async (local) => {
            const found = await findOldTastik(
              createLocalOldAppData(oldTastikPhones.everyday).data,
              {
                now: new Date("2026-11-01T12:00:00.000Z"),
                untitled: { list: "Untitled list", item: "Untitled item" },
              },
            );
            if (found.kind !== "ready") throw new Error("The everyday phone should be ready.");
            await local.importV4Data(found.payload);
            vi.setSystemTime(new Date(Date.parse("2026-11-01T12:00:00.000Z") + days * 86_400_000));
          },
        });
        await expect.element(page.getByText("Assistants", { exact: true })).toBeVisible();
        const row = page.getByText("Lists brought in");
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
      { oldApp: oldTastikPhones.none },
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
