import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine, ScheduleInput } from "@capshug/contracts";
import { setUses24hourClock } from "@quintal/mobile-testing/expo-localization";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { setPlatform } from "@quintal/mobile-testing/react-native";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page, type Locator } from "vitest/browser";
import MedicinesRoute from "../../app/(tabs)/(medicines)/medicines.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const today = "2026-12-04";

function daily(client: LocalCapshugClient, amount = 1): ScheduleInput {
  return {
    id: client.newId(),
    kind: "times",
    startsOn: today,
    times: [{ time: "08:00", amount }],
    every: 1,
    unit: "day",
  };
}

function asNeeded(client: LocalCapshugClient): ScheduleInput {
  return { id: client.newId(), kind: "as_needed", startsOn: today };
}

function rowsOf(pack: Locator) {
  return [...pack.element().children].map((row) =>
    [...row.children].map((half) => half.children.length),
  );
}

function add(
  client: LocalCapshugClient,
  medicine: Omit<CreateMedicine, "id" | "schedules"> & {
    id?: string;
    schedules?: CreateMedicine["schedules"];
  },
) {
  return client.createMedicine({
    id: client.newId(),
    schedules: [daily(client)],
    ...medicine,
  });
}

function card(name: string) {
  return page.getByRole("button", { name: `Actions for ${name}` });
}

afterEach(() => {
  setPlatform("ios");
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe("Capshug's Medicines screen", () => {
  const { show } = useTestScreen();

  test("MED-1 and STK-3: a pack shows what's left of it and when it runs out", async () => {
    await show(<MedicinesRoute />, {
      before: async (client) => {
        const made = await add(client, { name: "Losartana", form: "pill", stock: 10 });
        await client.recordStock(made.id, { id: client.newId(), kind: "adjust", count: 9 });
      },
    });
    const pack = page.getByLabelText("Losartana, 9 of 10 pills left");
    await expect.element(pack).toBeInTheDocument();
    expect(rowsOf(pack)).toEqual([[5, 5]]);
    await expect.element(page.getByText("9 of 10 pills left", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Stock runs out in 9 days")).toBeVisible();
  });

  test("on an iPad, packs fill rows of three sideways and two upright", async () => {
    await page.viewport(1210, 834);
    await show(<MedicinesRoute />, {
      before: async (client) => {
        for (const name of ["Atenolol", "Dipirona", "Losartana", "Omeprazol"])
          await add(client, { name, form: "pill", stock: 10 });
      },
    });
    const names = ["Atenolol", "Dipirona", "Losartana", "Omeprazol"];
    const lefts = () =>
      names.map((name) => Math.round(card(name).element().getBoundingClientRect().left));
    await expect.element(card("Omeprazol")).toBeVisible();
    const [first, second, third, fourth] = lefts();
    expect([first! < second!, second! < third!, fourth === first]).toEqual([true, true, true]);
    await page.viewport(834, 1210);
    await expect.poll(() => new Set(lefts()).size).toBe(2);
  });

  test('MED-1: with a box put away, the open box shows beside "+1 box" and the amount counts both', async () => {
    await show(<MedicinesRoute />, {
      before: (client) => add(client, { name: "Losartana", form: "pill", stock: 44, boxSize: 30 }),
    });
    const pack = page.getByLabelText("Losartana, 44 pills left");
    await expect.element(pack).toBeInTheDocument();
    expect(rowsOf(pack)).toEqual([
      [5, 5],
      [5, 5],
      [5, 5],
    ]);
    await expect.element(page.getByText("+1 box", { exact: true })).toBeVisible();
    await expect.element(page.getByText("44 pills left", { exact: true })).toBeVisible();
  });

  test("PLT-13: a screen reader reads a pack's row once, with the medicine's name first", async () => {
    await show(<MedicinesRoute />, {
      before: async (client) => {
        const made = await add(client, {
          name: "Losartana",
          strength: "50 mg",
          form: "pill",
          stock: 10,
        });
        await client.recordStock(made.id, { id: client.newId(), kind: "adjust", count: 9 });
      },
    });
    await expect
      .element(
        page.getByRole("button", {
          name: "Losartana, 50 mg, 9 of 10 pills left, Stock runs out in 9 days",
          exact: true,
        }),
      )
      .toBeInTheDocument();
  });

  test("MED-2: under its low-stock days the pack offers Refill, and a full one doesn't", async () => {
    await show(<MedicinesRoute />, {
      before: async (client) => {
        await add(client, { name: "Metformina", form: "pill", stock: 5 });
        await add(client, { name: "Losartana", form: "pill", stock: 30 });
        await add(client, { name: "Omeprazol", form: "capsule", stock: 0 });
      },
    });
    await expect.element(page.getByText("Stock runs out in 5 days")).toBeVisible();
    await expect.element(page.getByText("Out of stock")).toBeVisible();
    await expect.element(page.getByText("Stock runs out in 30 days")).toBeVisible();
    expect(page.getByRole("button", { name: "Refill", exact: true }).elements()).toHaveLength(2);
  });

  test("MED-4: liquids, creams and large bottles show a level, in their own units", async () => {
    await show(<MedicinesRoute />, {
      before: async (client) => {
        const syrup = await add(client, {
          name: "Xarope",
          form: "liquid",
          stock: 100,
          schedules: [daily(client, 5)],
        });
        await client.recordStock(syrup.id, { id: client.newId(), kind: "adjust", count: 95 });
        await add(client, {
          name: "Pomada",
          form: "cream",
          stock: 30,
          schedules: [asNeeded(client)],
        });
        await add(client, { name: "Vitamina D", form: "capsule", stock: 90 });
      },
    });
    for (const [label, lines] of [
      ["Xarope, 95 of 100 mL left", ["95 of 100 mL left", "Stock runs out in 19 days"]],
      ["Pomada, 30 of 30 g left", ["30 of 30 g left"]],
      [
        "Vitamina D, 90 of 90 capsules left",
        ["90 of 90 capsules left", "Stock runs out in 90 days"],
      ],
    ] as const) {
      const level = page.getByLabelText(label, { exact: true }).last();
      await expect.element(level).toBeInTheDocument();
      expect(level.element().children).toHaveLength(1);
      for (const line of lines) {
        await expect.element(page.getByText(line, { exact: true })).toBeVisible();
      }
    }
  });

  test("ADD-8: an insulin pen shows a level in units, and counted injections show a pack", async () => {
    await show(<MedicinesRoute />, {
      before: async (client) => {
        await add(client, {
          name: "Lantus",
          form: "injection",
          unit: "iu",
          stock: 300,
          schedules: [asNeeded(client)],
        });
        await add(client, {
          name: "Ozempic",
          form: "injection",
          stock: 4,
          schedules: [asNeeded(client)],
        });
      },
    });
    const pen = page.getByLabelText("Lantus, 300 of 300 units left", { exact: true }).last();
    await expect.element(pen).toBeInTheDocument();
    expect(pen.element().children).toHaveLength(1);
    await expect.element(page.getByText("300 of 300 units left", { exact: true })).toBeVisible();
    const pack = page.getByLabelText("Ozempic, 4 of 4 injections left", { exact: true }).last();
    await expect.element(pack).toBeInTheDocument();
    expect(rowsOf(pack)).toEqual([[4]]);
  });

  test("STK-7: a medicine without stock says it isn't counting", async () => {
    await show(<MedicinesRoute />, {
      before: (client) =>
        add(client, { name: "Dipirona", form: "pill", schedules: [asNeeded(client)] }),
    });
    await expect.element(page.getByText("Not counting")).toBeVisible();
    await expect.element(page.getByLabelText(/left$/)).not.toBeInTheDocument();
  });

  test("MED-3: a course end shows its last day and the days left, and a finished one says so", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-04T15:00:00.000Z"));
    await show(<MedicinesRoute />, {
      now: () => "2026-12-04T15:00:00.000Z",
      before: async (client) => {
        await add(client, {
          name: "Amoxicilina",
          form: "capsule",
          stock: 21,
          courseEndsAt: "2026-12-10T15:00:00.000Z",
        });
        await add(client, {
          name: "Prednisona",
          form: "pill",
          stock: 4,
          courseEndsAt: "2026-12-04T12:00:00.000Z",
        });
      },
    });
    await expect.element(page.getByText("Treatment ends Dec 10, in 6 days")).toBeVisible();
    await expect.element(page.getByText("Treatment finished")).toBeVisible();
    await expect.element(page.getByText("4 of 4 pills left", { exact: true })).toBeVisible();
  });

  test.each([
    { platform: "ios", opens: "menu" },
    { platform: "android", opens: "dialog" },
  ] as const)(
    "MED-6: pauses and resumes from the pack's actions, and archive takes it off the list, on $platform",
    async ({ platform, opens }) => {
      setPlatform(platform);
      const { client } = await show(<MedicinesRoute />, {
        before: (client) => add(client, { name: "Clonazepam", form: "pill", stock: 20 }),
      });
      await card("Clonazepam").click();
      const sheet = page.getByRole(opens);
      expect(
        sheet
          .getByRole("button")
          .elements()
          .map((button) => button.textContent)
          .filter(Boolean),
      ).toEqual([
        "Edit",
        "Refill",
        "Correct stock",
        "Treatment limit",
        "Pause",
        "Archive",
        "Delete",
      ]);
      await sheet.getByRole("button", { name: "Pause" }).click();
      await page
        .getByRole("alertdialog", { name: "Pause Clonazepam?" })
        .getByRole("button", { name: "Until I resume" })
        .click();
      await expect.element(page.getByText("Paused", { exact: true })).toBeVisible();
      await expect.element(page.getByText("20 of 20 pills left", { exact: true })).toBeVisible();

      await card("Clonazepam").click();
      await page.getByRole(opens).getByRole("button", { name: "Resume" }).click();
      await expect.element(page.getByText("Stock runs out in 20 days")).toBeVisible();

      await card("Clonazepam").click();
      await page.getByRole(opens).getByRole("button", { name: "Archive" }).click();
      await expect.element(page.getByText("No medicines yet")).toBeVisible();
      expect(await client.listMedicines()).toMatchObject([
        { name: "Clonazepam", status: "archived" },
      ]);
    },
  );

  test("MED-6: a swipe deletes after asking, in Portuguese", async () => {
    const { client } = await show(<MedicinesRoute />, {
      locale: "pt-BR",
      before: (client) => add(client, { name: "Losartana", form: "pill", stock: 20 }),
    });
    await page.getByRole("button", { name: "Apagar", exact: true }).click();
    const asked = page.getByRole("alertdialog", { name: "Apagar Losartana?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        "As doses, reposições e o histórico dele também são apagados. Não dá para desfazer.",
      );
    await asked.getByRole("button", { name: "Apagar" }).click();
    await expect.element(page.getByText("Nenhum remédio ainda")).toBeVisible();
    expect(await client.listMedicines()).toEqual([]);
  });

  test("MED-6: a swipe archives", async () => {
    const { client } = await show(<MedicinesRoute />, {
      before: (client) => add(client, { name: "Losartana", form: "pill" }),
    });
    await page.getByRole("button", { name: "Archive", exact: true }).click();
    await expect.poll(() => client.listMedicines()).toMatchObject([{ status: "archived" }]);
  });

  test("the empty state and the header both open the form to add a medicine", async () => {
    await show(<MedicinesRoute />);
    await expect.element(page.getByText("No medicines yet")).toBeVisible();
    const add = page.getByRole("button", { name: "Add medicine" });
    expect(add.elements()).toHaveLength(2);
    await add.first().click();
    await add.last().click();
    expect(routerNavigations()).toEqual(["/medicines/add", "/medicines/add"]);
  });

  test("MED-6: Edit and Treatment limit open their screens, and Pause offers a date", async () => {
    await show(<MedicinesRoute />, {
      before: (client) =>
        add(client, {
          id: "00000000-0000-4000-8000-0000000000aa",
          name: "Losartana",
          form: "pill",
        }),
    });
    for (const action of ["Edit", "Treatment limit", "Pause"]) {
      await card("Losartana").click();
      await page.getByRole("menu").getByRole("button", { name: action, exact: true }).click();
    }
    await page
      .getByRole("alertdialog", { name: "Pause Losartana?" })
      .getByRole("button", { name: "Until a date" })
      .click();
    const at = "/medicines/00000000-0000-4000-8000-0000000000aa";
    expect(routerNavigations()).toEqual([`${at}/edit`, `${at}/treatment-limit`, `${at}/pause`]);
  });

  test.each([
    { locale: "pt-BR", uses24hourClock: false, says: /^Pausado até 5 de dez\. às 0?8:00\sAM$/ },
    { locale: "en", uses24hourClock: true, says: /^Paused until Dec 5 at 08:00$/ },
  ] as const)(
    "LIF-1 in $locale: the resume time follows the phone's clock, not the language",
    async ({ locale, uses24hourClock, says }) => {
      setUses24hourClock(uses24hourClock);
      await show(<MedicinesRoute />, {
        locale,
        before: async (client) => {
          const made = await add(client, { name: "Clonazepam", form: "pill", stock: 20 });
          await client.pauseMedicine(made.id, { until: new Date(2099, 11, 5, 8).toISOString() });
        },
      });
      await expect.element(page.getByText(says)).toBeVisible();
    },
  );

  test("a list that fails to load offers Try again", async () => {
    await show(<MedicinesRoute />, {
      before: async (client) => {
        await add(client, { name: "Losartana", form: "pill", stock: 20 });
        client.failNext("listMedicines", new Error("connection reset"));
      },
    });
    await expect.element(page.getByText("Your medicines didn't load.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(card("Losartana")).toBeVisible();
  });

  test("offline, the list stays and a change that needs a connection says so", async () => {
    const { client } = await show(<MedicinesRoute />, {
      before: (client) => add(client, { name: "Losartana", form: "pill", stock: 20 }),
    });
    await expect.element(card("Losartana")).toBeVisible();
    onlineManager.setOnline(false);
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("You're offline. Refills and other changes need a connection.");
    await card("Losartana").click();
    await page.getByRole("menu").getByRole("button", { name: "Archive" }).click();
    await expect
      .element(page.getByRole("alertdialog"))
      .toHaveAccessibleName("This change needs a connection. Try again when you're back online.");
    await expect.element(card("Losartana")).toBeVisible();
    expect(await client.listMedicines()).toMatchObject([{ status: "active" }]);
  });
});
