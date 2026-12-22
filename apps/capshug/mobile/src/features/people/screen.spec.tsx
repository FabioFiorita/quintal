import { messageRead, read } from "@capshug/contracts/testing";
import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine } from "@capshug/contracts";
import { translator } from "@capshug/i18n";
import { setRegionCode } from "@quintal/mobile-testing/expo-localization";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import NewPersonRoute from "../../app/account/people/new.tsx";
import PeopleRoute from "../../app/account/people/index.tsx";
import DescribeRoute from "../../app/medicines/add/describe.tsx";
import ManualRoute from "../../app/medicines/add/manual.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { AddMedicineFlow } from "../ai-add/flow.tsx";
import { EditMedicineScreen } from "../edit-medicine/screen.tsx";
import { MedicinePageScreen } from "../medicine-page/screen.tsx";
import { TakeAsNeededScreen } from "../take-as-needed/screen.tsx";
import { TookItScreen } from "../took-it/screen.tsx";
import { PersonScreen } from "./person-screen.tsx";

const t = translator("en");
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const here = { timeZone: () => timeZone };
const today = "2026-12-04";
const motherId = "00000000-0000-4000-8000-0000000000b1";
const medicineId = "00000000-0000-4000-8000-0000000000b2";
const at = (hours: number, minutes = 0) => new Date(2026, 11, 4, hours, minutes);
const button = (name: string) => page.getByRole("button", { name, exact: true });
const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });
const said = (text: string) => page.getByText(text, { exact: true });

function add(client: LocalCapshugClient, name: string, medicine: Partial<CreateMedicine> = {}) {
  return client.createMedicine({
    id: client.newId(),
    name,
    form: "pill",
    stock: 10,
    schedules: [{ id: client.newId(), kind: "as_needed", startsOn: today }],
    ...medicine,
  });
}

const addMother = (client: LocalCapshugClient) =>
  client.createPerson({ id: motherId, name: "Mãe" });

async function owners(client: LocalCapshugClient) {
  const names = new Map((await client.people()).map(({ id, name }) => [id, name || "me"]));
  const medicines = await client.listMedicines();
  return Object.fromEntries(medicines.map(({ name, personId }) => [name, names.get(personId)]));
}

beforeEach(() => {
  setRegionCode("BR");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at(7));
});

afterEach(() => {
  setRegionCode("US");
  vi.useRealTimers();
});

describe("PPL-2: people in Settings", () => {
  const { show } = useTestScreen();

  test("a new account lists only its holder, and adding a person keeps their name", async () => {
    const { client } = await show(
      <>
        <PeopleRoute />
        <NewPersonRoute />
      </>,
      here,
    );
    await expect.element(said("Me")).toBeVisible();
    await button("Save").click();
    await expect.element(said("Enter a name.")).toBeVisible();
    await textbox("What do you call this person?").fill("  Dona   Lúcia ");
    await button("Save").click();
    await expect.element(button("Dona Lúcia, No medicines")).toBeVisible();
    expect(await client.people()).toMatchObject([
      { isSelf: true },
      { name: "Dona Lúcia", isSelf: false, timeZone },
    ]);
    expect(routerNavigations()).toEqual(["back"]);
  });

  test("Settings counts people only when there is more than one, and five fill the account", async () => {
    await show(
      <>
        <AccountRoute />
        <PeopleRoute />
      </>,
      {
        ...here,
        before: async (local) => {
          for (const name of ["Mãe", "Pai", "Pedro", "Bia"])
            await local.createPerson({ id: local.newId(), name });
        },
      },
    );
    await expect.element(button("Bia, No medicines")).toBeVisible();
    await expect.element(button("Add person")).not.toBeInTheDocument();
    await expect.element(said("An account has room for 5 people, you included.")).toBeVisible();
    await button("People").click();
    expect(routerNavigations()).toEqual(["/account/people"]);
  });

  test("renaming and moving a person to another time zone changes only them", async () => {
    const { client } = await show(<PersonScreen personId={motherId} />, {
      ...here,
      before: addMother,
    });
    await textbox("What do you call this person?").fill("Lúcia");
    await button("Time zone").click();
    await page.getByText("Lisbon", { exact: true }).click();
    await button("Save").click();
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect(await client.people()).toMatchObject([
      { isSelf: true, timeZone },
      { name: "Lúcia", timeZone: "Europe/Lisbon" },
    ]);
  });

  test("deleting a person asks first and deletes only their medicines", async () => {
    const { client } = await show(<PersonScreen personId={motherId} />, {
      ...here,
      before: async (local) => {
        await add(local, "Dipirona");
        await addMother(local);
        await add(local, "Losartana", { personId: motherId });
      },
    });
    await button("Delete person").click();
    const asked = page.getByRole("alertdialog", { name: "Delete Mãe?" });
    await expect.element(asked).toBeVisible();
    expect(await client.listMedicines()).toHaveLength(2);
    await asked.getByRole("button", { name: "Delete" }).click();
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect(await owners(client)).toEqual({ Dipirona: "me" });
    expect(await client.people()).toHaveLength(1);
  });
});

describe("PPL-2: whose medicine it is", () => {
  const { show } = useTestScreen();

  test("a medicine added by hand goes to the person chosen, and with one person nothing is asked", async () => {
    const { client } = await show(
      <AddMedicineFlow>
        <ManualRoute />
      </AddMedicineFlow>,
      {
        ...here,
        before: async (local) => {
          await add(local, "Dipirona");
          await addMother(local);
        },
      },
    );
    await expect.element(said("Who is it for?")).toBeVisible();
    await button("Mãe").click();
    await textbox("Name").fill("Losartana");
    await button("Add").click();
    await expect.poll(() => owners(client)).toEqual({ Dipirona: "me", Losartana: "Mãe" });
  });

  test("nothing is saved until the phone knows who is in the account", async () => {
    let loads = false;
    const { client } = await show(
      <AddMedicineFlow>
        <ManualRoute />
      </AddMedicineFlow>,
      {
        ...here,
        before: async (local) => {
          await addMother(local);
          const people = local.people.bind(local);
          vi.spyOn(local, "people").mockImplementation((signal) =>
            loads ? people(signal) : Promise.reject(new TypeError("Network request failed")),
          );
        },
      },
    );
    const created = vi.spyOn(client, "createMedicine");
    await textbox("Name").fill("Losartana");
    await button("Add").click();
    await expect.element(said(t("app.unexpectedError"))).toBeVisible();
    loads = true;
    await button("Add").click();
    await expect.element(said("Who is it for?")).toBeVisible();
    expect(created).not.toHaveBeenCalled();
    await button("Mãe").click();
    await button("Add").click();
    await expect.poll(() => owners(client)).toEqual({ Losartana: "Mãe" });
  });

  test("the chat asks for whom before it saves", async () => {
    const { client } = await show(
      <AddMedicineFlow>
        <DescribeRoute />
      </AddMedicineFlow>,
      {
        ...here,
        before: async (local) => {
          await addMother(local);
          local.ai.answer(messageRead([read()]));
        },
      },
    );
    await page.getByRole("textbox").fill("Losartana 50 mg, 1 comprimido às 8h");
    await button(t("medicineChat.send")).click();
    await button("60").click();
    await expect.element(said("Who is it for?")).toBeVisible();
    await button("Mãe").click();
    await button(t("aiAdd.confirm")).click();
    await expect.poll(() => owners(client)).toEqual({ Losartana: "Mãe" });
  });

  test.each([
    { chosen: "Mãe", owner: "Mãe", sent: motherId },
    { chosen: "Me", owner: "me", sent: undefined },
  ])(
    "editing with $chosen chosen leaves the medicine with them",
    async ({ chosen, owner, sent }) => {
      const { client } = await show(<EditMedicineScreen medicineId={medicineId} />, {
        ...here,
        before: async (local) => {
          await addMother(local);
          await add(local, "Losartana", { id: medicineId });
        },
      });
      const updated = vi.spyOn(client, "updateMedicine");
      await expect.element(said("Who is it for?")).toBeVisible();
      await button(chosen).click();
      await button("Save").click();
      await expect.poll(() => updated.mock.settledResults.length).toBe(1);
      expect(updated.mock.calls[0]?.[1].personId).toBe(sent);
      await expect.poll(() => owners(client)).toEqual({ Losartana: owner });
    },
  );

  test("the medicine's page and the as-needed question name the person", async () => {
    await show(
      <>
        <MedicinePageScreen medicineId={medicineId} />
        <TakeAsNeededScreen medicineId={medicineId} />
      </>,
      {
        ...here,
        before: async (local) => {
          await addMother(local);
          await add(local, "Dipirona", { id: medicineId, personId: motherId });
        },
      },
    );
    await expect.element(said("For Mãe")).toBeVisible();
    await expect.element(textbox("How many did Mãe take?")).toBeVisible();
  });

  test("a missed dose asks when that person took it", async () => {
    let doseId = "";
    function Missed() {
      return <TookItScreen doseId={doseId} />;
    }
    const { client } = await show(<Missed />, {
      ...here,
      before: async (local) => {
        await addMother(local);
        await add(local, "Losartana", {
          personId: motherId,
          schedules: [
            {
              id: local.newId(),
              kind: "times",
              startsOn: today,
              times: ["08:00", "09:00"].map((time) => ({ time, amount: 1 })),
              every: 1,
              unit: "day",
            },
          ],
        });
        vi.setSystemTime(at(9, 15));
        doseId = (await local.day(today)).missed[0]?.id ?? "";
      },
    });
    await expect.element(page.getByLabelText("What time did Mãe take it?")).toBeVisible();
    await button("Took it at 9:15 AM").click();
    await expect.poll(async () => (await client.listMedicines())[0]?.stock).toBe(9);
  });
});
