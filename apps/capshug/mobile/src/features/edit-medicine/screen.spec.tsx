import type { LocalCapshugClient } from "@capshug/client/local";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { setPlatform } from "@quintal/mobile-testing/react-native";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { pick, pickerField } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";
import { EditMedicineScreen } from "./screen.tsx";

const medicineId = "00000000-0000-4000-8000-0000000000aa";
const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });
const button = (name: string) => page.getByRole("button", { name, exact: true });

function addLosartana(client: LocalCapshugClient) {
  return client.createMedicine({
    id: medicineId,
    name: "Losartana",
    form: "pill",
    strength: "50 mg",
    stock: 30,
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: "2026-12-01",
        times: [{ time: "08:00", amount: 1 }],
        every: 1,
        unit: "day",
      },
    ],
  });
}

afterEach(() => {
  onlineManager.setOnline(true);
});

describe("editing a medicine on the phone", () => {
  const { show } = useTestScreen();

  test("ADD-10: moving 08:00 to 09:00 starts a new revision, and saving closes the editor", async () => {
    const { client } = await show(<EditMedicineScreen medicineId={medicineId} />, {
      before: addLosartana,
    });
    const before = (await client.listMedicines())[0]?.schedules[0];
    await expect.element(textbox("Name")).toHaveValue("Losartana");
    await expect.element(textbox("Strength (optional)")).toHaveValue("50 mg");
    await expect.element(pickerField("Starts on")).toHaveValue("2026-12-01");
    await pick(pickerField("Time 1"), "09:00");
    const updated = vi.spyOn(client, "updateMedicine");
    const refetched = client.holdNext("listMedicines");
    await button("Save changes").click();
    await expect.poll(() => updated.mock.settledResults.length).toBe(1);
    await expect.element(button("Save changes")).toBeVisible();
    refetched();
    await expect.poll(routerNavigations).toEqual(["back"]);
    const after = (await client.listMedicines())[0];
    expect(after?.schedules).toMatchObject([
      { id: before?.id, startsOn: "2026-12-01", times: [{ time: "09:00", amount: 1 }] },
    ]);
    expect(after?.schedules[0]?.effectiveFrom).not.toBe(before?.effectiveFrom);
    expect(after?.version).toBe(2);
  });

  test("a rename keeps the schedule's revision", async () => {
    const { client } = await show(<EditMedicineScreen medicineId={medicineId} />, {
      before: addLosartana,
    });
    const before = (await client.listMedicines())[0]?.schedules;
    await textbox("Name").fill("Losartana Potássica");
    await textbox("Strength (optional)").fill("");
    await button("Save changes").click();
    await expect.poll(routerNavigations).toEqual(["back"]);
    const after = (await client.listMedicines())[0];
    expect(after).toMatchObject({ name: "Losartana Potássica", strength: null });
    expect(after?.schedules).toEqual(before);
  });

  test("reloads the other device's version with a note when the medicine changed elsewhere, then saves what it shows", async () => {
    const { client } = await show(<EditMedicineScreen medicineId={medicineId} />, {
      before: addLosartana,
    });
    const name = async () => (await client.listMedicines())[0]?.name;
    await textbox("Name").fill("Losartana 100");
    await client.updateMedicine(medicineId, { version: 1, name: "Losartana genérica" });
    window.dispatchEvent(new Event("visibilitychange"));
    await expect.poll(async () => (await client.listMedicines())[0]?.version).toBe(2);
    await expect.element(textbox("Name")).toHaveValue("Losartana 100");
    await button("Save changes").click();
    await expect
      .element(page.getByText("This medicine changed on another device. Review it and save again."))
      .toBeVisible();
    await expect.element(textbox("Name")).toHaveValue("Losartana genérica");
    expect(await name()).toBe("Losartana genérica");
    expect(routerNavigations()).toEqual([]);
    await textbox("Name").fill("Losartana 50");
    const saved = vi.spyOn(client, "updateMedicine");
    const refetched = client.holdNext("listMedicines");
    await button("Save changes").click();
    await expect.poll(() => saved.mock.settledResults.length).toBe(1);
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    refetched();
    await expect.poll(name).toBe("Losartana 50");
    await expect.poll(routerNavigations).toEqual(["back"]);
  });

  test("ADD-8: an insulin opens counting units, and keeps them through a rename", async () => {
    const { client } = await show(<EditMedicineScreen medicineId={medicineId} />, {
      before: (client) =>
        client.createMedicine({
          id: medicineId,
          name: "Lantus",
          form: "injection",
          unit: "iu",
          stock: 300,
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-01" }],
        }),
    });
    await expect.element(button("Units")).toHaveAttribute("aria-selected", "true");
    await textbox("Name").fill("Lantus Solostar");
    await button("Save changes").click();
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect((await client.listMedicines())[0]).toMatchObject({
      name: "Lantus Solostar",
      unit: "iu",
    });
  });

  test("ADD-8: switching an insulin to count injections saves the count", async () => {
    const { client } = await show(<EditMedicineScreen medicineId={medicineId} />, {
      before: (client) =>
        client.createMedicine({
          id: medicineId,
          name: "Lantus",
          form: "injection",
          unit: "iu",
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-01" }],
        }),
    });
    await button("Injections").click();
    await button("Save changes").click();
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect((await client.listMedicines())[0]).toMatchObject({ form: "injection", unit: "count" });
  });

  test("ADD-8: an insulin changed to a pill saves as a count", async () => {
    const { client } = await show(<EditMedicineScreen medicineId={medicineId} />, {
      before: (client) =>
        client.createMedicine({
          id: medicineId,
          name: "Lantus",
          form: "injection",
          unit: "iu",
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-01" }],
        }),
    });
    await button("Pill").click();
    await expect.element(button("Units")).not.toBeInTheDocument();
    await button("Save changes").click();
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect((await client.listMedicines())[0]).toMatchObject({ form: "pill", unit: "count" });
  });

  test("ADD-11: Delete medicine asks first, then deletes it and closes", async () => {
    const { client } = await show(<EditMedicineScreen medicineId={medicineId} />, {
      before: addLosartana,
    });
    await button("Delete medicine").click();
    const asked = page.getByRole("alertdialog", { name: "Delete Losartana?" });
    await asked.getByRole("button", { name: "Cancel" }).click();
    expect(await client.listMedicines()).toHaveLength(1);
    const deleted = vi.spyOn(client, "deleteMedicine");
    const refetched = client.holdNext("listMedicines");
    await button("Delete medicine").click();
    await page
      .getByRole("alertdialog", { name: "Delete Losartana?" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect.poll(() => deleted.mock.settledResults.length).toBe(1);
    await expect.element(page.getByRole("progressbar")).toBeInTheDocument();
    await expect
      .element(page.getByText("This medicine was deleted on another device."))
      .not.toBeInTheDocument();
    refetched();
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect(await client.listMedicines()).toEqual([]);
  });

  test("a refused Save shows the field's problem and says to check the fields marked above", async () => {
    const { client } = await show(<EditMedicineScreen medicineId={medicineId} />, {
      before: addLosartana,
    });
    const updated = vi.spyOn(client, "updateMedicine");
    await textbox("Name").fill("");
    await button("Save changes").click();
    await expect.element(page.getByText("Enter the medicine's name.")).toBeVisible();
    await expect.element(page.getByText("Check the fields marked above.")).toBeVisible();
    await expect.element(textbox("Name")).toBeInViewport();
    expect(updated).not.toHaveBeenCalled();
  });

  test("offline, says saving needs a connection", async () => {
    await show(<EditMedicineScreen medicineId={medicineId} />, { before: addLosartana });
    await expect.element(textbox("Name")).toBeVisible();
    onlineManager.setOnline(false);
    await expect
      .element(page.getByText("You're offline. Saving a medicine needs a connection."))
      .toBeVisible();
    await button("Save changes").click();
    await expect
      .element(page.getByText("This change needs a connection. Try again when you're back online."))
      .toBeVisible();
  });

  test("on Android in Portuguese, the fields write the time and day as the phone is set", async () => {
    setPlatform("android");
    await show(<EditMedicineScreen medicineId={medicineId} />, {
      locale: "pt-BR",
      before: addLosartana,
    });
    await expect.element(pickerField("Horário 1")).toHaveAttribute("aria-valuetext", "08:00 AM");
    await expect
      .element(pickerField("Começa em"))
      .toHaveAttribute("aria-valuetext", "1 de dez. de 2026");
    await expect.element(button("Salvar alterações")).toBeVisible();
    await expect.element(button("Apagar remédio")).toBeVisible();
    await textbox("Nome").fill("");
    await button("Salvar alterações").click();
    await expect.element(page.getByText("Confira os campos marcados acima.")).toBeVisible();
  });
});
