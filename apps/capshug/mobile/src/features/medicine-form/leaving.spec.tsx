import { messageRead, read } from "@capshug/contracts/testing";
import type { Locale } from "@capshug/i18n";
import {
  forgetRouterNavigations,
  routerNavigations,
  systemBack,
} from "@quintal/mobile-testing/expo-router";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import DescribeRoute from "../../app/medicines/add/describe.tsx";
import EditRoute from "../../app/medicines/add/edit.tsx";
import ManualRoute from "../../app/medicines/add/manual.tsx";
import PhotoRoute from "../../app/medicines/add/photo.tsx";
import ReviewRoute from "../../app/medicines/add/review.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { AddMedicineFlow } from "../ai-add/flow.tsx";
import { EditMedicineScreen } from "../edit-medicine/screen.tsx";

const medicineId = "00000000-0000-4000-8000-0000000000aa";
const sentence = "Losartana 50 mg, 1 comprimido às 8h e às 20h";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const field = (name: string) => page.getByRole("textbox", { name, exact: true });
const question = () => page.getByRole("alertdialog", { name: "Discard changes?" });

function closesAtOnce() {
  systemBack();
  expect(question().query()).toBeNull();
  expect(routerNavigations()).toEqual(["back"]);
}

describe("leaving a medicine that isn't saved", () => {
  const { show } = useTestScreen();

  beforeEach(() => forgetRouterNavigations());

  async function keepThenDiscard(kept: () => Promise<void>) {
    systemBack();
    await question().getByRole("button", { name: "Keep editing" }).click();
    expect(routerNavigations()).toEqual([]);
    await kept();
    systemBack();
    await question().getByRole("button", { name: "Discard" }).click();
    expect(routerNavigations()).toEqual(["back"]);
  }

  const addByHand = (locale?: Locale) =>
    show(
      <AddMedicineFlow>
        <ManualRoute />
      </AddMedicineFlow>,
      { locale },
    );

  async function edit() {
    const shown = await show(<EditMedicineScreen medicineId={medicineId} />, {
      before: (local) =>
        local.createMedicine({
          id: medicineId,
          name: "Losartana",
          form: "pill",
          schedules: [{ id: local.newId(), kind: "as_needed", startsOn: "2026-12-01" }],
        }),
    });
    await expect.element(field("Name")).toHaveValue("Losartana");
    return shown;
  }

  async function describeOne() {
    await show(
      <AddMedicineFlow>
        <DescribeRoute />
        <EditRoute />
      </AddMedicineFlow>,
      { before: async (local) => local.ai.answer(messageRead([read()])) },
    );
    await field("Message").fill(sentence);
    await button("Send message").click();
    await button("60").click();
    await expect.element(button("Confirm")).toBeVisible();
  }

  async function readPhoto() {
    const { photos } = await show(
      <AddMedicineFlow>
        <PhotoRoute />
        <ReviewRoute />
      </AddMedicineFlow>,
      { before: async (local) => local.ai.answer(messageRead([read()])) },
    );
    photos.willPick("library", {
      base64: "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8U",
    });
    await button("Choose a photo").click();
    await expect.element(button("Confirm")).toBeVisible();
  }

  test("a new medicine asks, keeps what was typed, and goes back on Discard", async () => {
    await addByHand();
    await field("Name").fill("Dipirona");
    await keepThenDiscard(() => expect.element(field("Name")).toHaveValue("Dipirona"));
  });

  test("an empty form, or one emptied again, closes at once", async () => {
    await addByHand();
    await field("Name").fill("Dipirona");
    await field("Name").fill("");
    closesAtOnce();
  });

  test("adding the medicine closes the sheet without asking", async () => {
    const { client } = await addByHand();
    await field("Name").fill("Dipirona");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect(question().query()).toBeNull();
    expect(await client.listMedicines()).toHaveLength(1);
  });

  test("a changed medicine asks", async () => {
    await edit();
    await field("Name").fill("Losartana 50");
    await keepThenDiscard(() => expect.element(field("Name")).toHaveValue("Losartana 50"));
  });

  test("a medicine nobody changed closes at once", async () => {
    await edit();
    closesAtOnce();
  });

  test("saving a changed medicine doesn't ask", async () => {
    await edit();
    await field("Name").fill("Losartana 50");
    await button("Save").click();
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect(question().query()).toBeNull();
  });

  test("the chat asks while a medicine in it isn't added, and not after", async () => {
    await describeOne();
    systemBack();
    await question().getByRole("button", { name: "Keep editing" }).click();
    await button("Confirm").click();
    await expect.element(button("Done")).toBeVisible();
    closesAtOnce();
  });

  test("the chat asks with a message that wasn't sent", async () => {
    await show(
      <AddMedicineFlow>
        <DescribeRoute />
      </AddMedicineFlow>,
    );
    await field("Message").fill(sentence);
    await keepThenDiscard(() => expect.element(field("Message")).toHaveValue(sentence));
  });

  test("a medicine read from a photo asks, and Confirm closes the sheet without asking", async () => {
    await readPhoto();
    systemBack();
    await question().getByRole("button", { name: "Keep editing" }).click();
    await button("Confirm").click();
    await expect.poll(routerNavigations).toEqual(["/medicines/add/review", "navigation.goBack"]);
    expect(question().query()).toBeNull();
  });

  test("asks in Portuguese", async () => {
    await addByHand("pt-BR");
    await field("Nome").fill("Dipirona");
    systemBack();
    const asking = page.getByRole("alertdialog", { name: "Descartar alterações?" });
    await expect.element(asking.getByRole("button", { name: "Continuar editando" })).toBeVisible();
    await asking.getByRole("button", { name: "Descartar" }).click();
    expect(routerNavigations()).toEqual(["back"]);
  });
});
