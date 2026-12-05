import type { LocalCapshugClient } from "@capshug/client/local";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import ArchivedMedicinesRoute from "../../app/archived-medicines.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const today = "2026-12-04";

async function add(client: LocalCapshugClient, name: string, strength?: string) {
  return client.createMedicine({
    id: client.newId(),
    name,
    strength,
    form: "pill",
    stock: 20,
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: today,
        times: [{ time: "08:00", amount: 1 }],
        every: 1,
        unit: "day",
      },
    ],
  });
}

async function archive(client: LocalCapshugClient, name: string, strength?: string) {
  const made = await add(client, name, strength);
  return client.archiveMedicine(made.id);
}

function names() {
  return page
    .getByRole("heading")
    .elements()
    .map((heading) => heading.textContent);
}

afterEach(() => {
  onlineManager.setOnline(true);
});

describe("Capshug's Archived medicines screen", () => {
  const { show } = useTestScreen();

  test("LIF-4: lists archived medicines by name and restores one with its schedules", async () => {
    const { client } = await show(<ArchivedMedicinesRoute />, {
      before: async (client) => {
        await archive(client, "Losartana", "50 mg");
        await add(client, "Metformina");
        await archive(client, "Aspirina");
      },
    });
    await expect.element(page.getByText("Losartana")).toBeVisible();
    expect(names()).toEqual(["Aspirina", "Losartana"]);
    await expect.element(page.getByText("50 mg")).toBeVisible();

    await page.getByRole("button", { name: "Restore Losartana" }).click();
    await expect.element(page.getByText("Losartana")).not.toBeInTheDocument();
    expect(names()).toEqual(["Aspirina"]);
    expect((await client.listMedicines()).find(({ name }) => name === "Losartana")).toMatchObject({
      status: "active",
      schedules: [{ kind: "times", times: [{ time: "08:00", amount: 1 }] }],
    });

    await page.getByRole("button", { name: "Restore Aspirina" }).click();
    await expect.element(page.getByText("No archived medicines")).toBeVisible();
    expect((await client.listMedicines()).map(({ status }) => status)).toEqual([
      "active",
      "active",
      "active",
    ]);
  });

  test("LIF-4: restores in Portuguese until the archive is empty", async () => {
    const { client } = await show(<ArchivedMedicinesRoute />, {
      locale: "pt-BR",
      before: (client) => archive(client, "Losartana"),
    });
    await page.getByRole("button", { name: "Restaurar Losartana" }).click();
    await expect.element(page.getByText("Nenhum remédio arquivado")).toBeVisible();
    expect(await client.listMedicines()).toMatchObject([{ name: "Losartana", status: "active" }]);
  });

  test("without archived medicines, says so and leaves active ones out", async () => {
    await show(<ArchivedMedicinesRoute />, { before: (client) => add(client, "Metformina") });
    await expect.element(page.getByText("No archived medicines")).toBeVisible();
    await expect.element(page.getByText("Metformina")).not.toBeInTheDocument();
  });

  test("offline, keeps the list and a restore says it needs a connection", async () => {
    const { client } = await show(<ArchivedMedicinesRoute />, {
      before: (client) => archive(client, "Losartana"),
    });
    await expect.element(page.getByText("Losartana")).toBeVisible();
    onlineManager.setOnline(false);
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("You're offline. Restoring a medicine needs a connection.");
    await page.getByRole("button", { name: "Restore Losartana" }).click();
    await expect
      .element(page.getByRole("alertdialog"))
      .toHaveAccessibleName("This change needs a connection. Try again when you're back online.");
    await expect.element(page.getByText("Losartana")).toBeVisible();
    expect(await client.listMedicines()).toMatchObject([{ status: "archived" }]);
  });

  test("offline in Portuguese, says restoring needs a connection", async () => {
    await show(<ArchivedMedicinesRoute />, {
      locale: "pt-BR",
      before: (client) => archive(client, "Losartana"),
    });
    await expect.element(page.getByText("Losartana")).toBeVisible();
    onlineManager.setOnline(false);
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Você está offline. Restaurar um remédio precisa de conexão.");
  });

  test("a list that fails to load offers Try again", async () => {
    await show(<ArchivedMedicinesRoute />, {
      before: async (client) => {
        await archive(client, "Losartana");
        client.failNext("listMedicines", new Error("connection reset"));
      },
    });
    await expect.element(page.getByText("Your medicines didn't load.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(page.getByRole("button", { name: "Restore Losartana" })).toBeVisible();
  });
});
