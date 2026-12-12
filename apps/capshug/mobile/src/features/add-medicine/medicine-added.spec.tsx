import { CapshugApiError } from "@capshug/client";
import type { MedicineReading } from "@capshug/contracts";
import { translator } from "@capshug/i18n";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import DescribeRoute from "../../app/medicines/add/describe.tsx";
import ManualRoute from "../../app/medicines/add/manual.tsx";
import PhotoRoute from "../../app/medicines/add/photo.tsx";
import ReviewRoute from "../../app/medicines/add/review.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { AddMedicineFlow } from "../ai-add/flow.tsx";

type Read = MedicineReading["medicines"][number];

const t = translator("en");
const sentence = "Losartana 50 mg, 1 comprimido às 8h e às 20h";
const boxPhoto = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8U";
const button = (name: string) => page.getByRole("button", { name, exact: true });
const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });

function read(name: string): Read {
  return {
    name,
    strength: "50 mg",
    form: "pill",
    unit: "count",
    amount: 1,
    times: ["08:00"],
    everyHours: null,
    courseDays: null,
    boxSize: null,
    notes: null,
  };
}

const byHand = (
  <AddMedicineFlow>
    <ManualRoute />
  </AddMedicineFlow>
);
const photoStep = (
  <AddMedicineFlow>
    <PhotoRoute />
    <ReviewRoute />
  </AddMedicineFlow>
);
const describeStep = (
  <AddMedicineFlow>
    <DescribeRoute />
    <ReviewRoute />
  </AddMedicineFlow>
);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-04T15:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("PLT-8: medicines added in analytics", () => {
  const { show } = useTestScreen();

  async function confirm(label: string = t("aiAdd.confirm")) {
    await button(label).click();
    await expect.poll(routerNavigations).toContain("navigation.goBack");
  }

  test("by hand records medicine_added with created_via manual and never the name", async () => {
    const { analytics } = await show(byHand);
    await textbox("Name").fill("Amoxicilina");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    await expect
      .poll(analytics.read)
      .toContainEqual({ event: "medicine_added", properties: { created_via: "manual" } });
    expect(JSON.stringify(analytics.read())).not.toContain("Amoxicilina");
  });

  test("a photo of a prescription records one medicine_added per medicine saved, as photo", async () => {
    const { analytics, photos } = await show(photoStep, {
      before: async (local) =>
        local.ai.answer({ medicines: [read("Losartana"), read("Metformina")] }),
    });
    photos.willPick("camera", { base64: boxPhoto });
    await button(t("aiAdd.takePhoto")).click();
    await confirm(t("aiAdd.confirmAll"));
    const added = () => analytics.read().filter(({ event }) => event === "medicine_added");
    await expect.poll(added).toEqual([
      { event: "medicine_added", properties: { created_via: "photo" } },
      { event: "medicine_added", properties: { created_via: "photo" } },
    ]);
    expect(JSON.stringify(analytics.read())).not.toMatch(/Losartana|Metformina/);
  });

  test("a typed sentence records created_via text", async () => {
    const { analytics, client } = await show(describeStep, {
      before: async (local) => local.ai.answer({ medicines: [read("Losartana")] }),
    });
    await textbox(t("aiAdd.sentence")).fill(sentence);
    await button(t("aiAdd.continue")).click();
    await confirm();
    await expect
      .poll(analytics.read)
      .toContainEqual({ event: "medicine_added", properties: { created_via: "text" } });
    expect(await client.listMedicines()).toMatchObject([{ createdVia: "text" }]);
  });

  test("a dictated sentence records created_via voice, even after a word is corrected by typing", async () => {
    const { analytics, client } = await show(describeStep, {
      speech: { reply: { transcript: sentence } },
      before: async (local) => local.ai.answer({ medicines: [read("Losartana")] }),
    });
    await button(t("aiAdd.speak")).click();
    await expect.element(textbox(t("aiAdd.sentence"))).toHaveValue(sentence);
    await textbox(t("aiAdd.sentence")).fill(`${sentence}.`);
    await button(t("aiAdd.continue")).click();
    await confirm();
    await expect
      .poll(analytics.read)
      .toContainEqual({ event: "medicine_added", properties: { created_via: "voice" } });
    expect(await client.listMedicines()).toMatchObject([{ createdVia: "voice" }]);
  });

  test("a dictated sentence that is cleared and typed again counts as typed", async () => {
    const { analytics } = await show(describeStep, {
      speech: { reply: { transcript: sentence } },
      before: async (local) => local.ai.answer({ medicines: [read("Losartana")] }),
    });
    await button(t("aiAdd.speak")).click();
    await expect.element(textbox(t("aiAdd.sentence"))).toHaveValue(sentence);
    await textbox(t("aiAdd.sentence")).fill("");
    await textbox(t("aiAdd.sentence")).fill(sentence);
    await button(t("aiAdd.continue")).click();
    await confirm();
    await expect
      .poll(analytics.read)
      .toContainEqual({ event: "medicine_added", properties: { created_via: "text" } });
  });

  test("a save that fails records nothing", async () => {
    const { analytics } = await show(byHand, {
      before: async (local) =>
        local.failNext(
          "createMedicine",
          new CapshugApiError(409, { error: "medicine_limit_reached" }),
        ),
    });
    await textbox("Name").fill("Amoxicilina");
    await button("Add").click();
    await expect.element(page.getByText(t("medicines.limitReached"))).toBeVisible();
    expect(analytics.read().filter(({ event }) => event === "medicine_added")).toEqual([]);
  });
});
