import { TastikApiError } from "@tastik/client";
import type { ItemDraft } from "@tastik/contracts";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

function draft(name: string): ItemDraft {
  return { name, kind: null, count: null, amount: null, stage: null };
}

const beachWeekend = {
  name: "Beach weekend",
  kind: "simple",
  icon: "luggage",
  items: ["Sunscreen", "Towels", "Swimsuit", "Flip-flops"].map(draft),
};

describe("Describe a list", () => {
  const { state, open } = useTestApp(320);
  const heading = () => page.getByRole("heading", { level: 1 });

  async function describeList(description: string, labels = english) {
    await page.getByRole("button", { name: labels.newList }).first().click();
    await page.getByRole("button", { name: labels.describe, exact: true }).click();
    await page.getByRole("textbox", { name: labels.description }).fill(description);
    await page.getByRole("button", { name: labels.create, exact: true }).click();
  }

  test("opens the list the description made, with its items", async () => {
    const client = open("/", { before: (local) => local.ai.answer(beachWeekend) });
    await describeList("Packing for a beach weekend");
    await expect.element(heading()).toHaveTextContent("Beach weekend");
    await expect.element(page.getByText("Flip-flops", { exact: true })).toBeVisible();
    const [list] = await client.listLists();
    expect(list).toMatchObject({ name: "Beach weekend", kind: "simple", icon: "luggage" });
    expect(state.analytics.read()).toContainEqual({
      event: "list_created",
      properties: { kind: "simple" },
    });
    expect(document.documentElement.scrollWidth).toBe(320);
  });

  test("says AI features aren't available when the model fails, and keeps the description", async () => {
    const client = open("/");
    await describeList("Packing for a beach weekend");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "AI features aren't available right now. Create the list by name, or try again later.",
      );
    await expect
      .element(page.getByRole("textbox", { name: "Description" }))
      .toHaveValue("Packing for a beach weekend");
    expect(await client.listLists()).toEqual([]);
  });

  test("names the day the monthly limit resets", async () => {
    open("/", {
      before: (local) =>
        local.failNext(
          "describeList",
          new TastikApiError(429, {
            error: "ai_limit_reached",
            resetsAt: "2027-01-01T00:00:00.000Z",
          }),
        ),
    });
    await describeList("Packing for a beach weekend");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("You've reached this month's limit. It resets on January 1.");
  });

  test("the description takes what was said from the mic in the field, and waits for Create", async () => {
    const client = open("/", {
      before: (local) => local.ai.answer(beachWeekend),
      speech: { reply: { transcript: "for a beach weekend" } },
    });
    await page.getByRole("button", { name: "New list" }).first().click();
    const description = page.getByRole("textbox", { name: "Description" });
    await description.fill("Packing");
    await page.getByRole("button", { name: "Dictate" }).click();
    await expect.element(description).toHaveValue("Packing for a beach weekend");
    await expect.element(page.getByRole("button", { name: "Dictate" })).toBeVisible();
    expect(state.speech.read()).toEqual([{ call: "listen", language: "en", locale: "en-US" }]);
    expect(await client.listLists()).toEqual([]);
    expect(document.documentElement.scrollWidth).toBe(320);
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect.element(heading()).toHaveTextContent("Beach weekend");
  });

  test("shows it is listening, and stops listening on Name it", async () => {
    open("/");
    await page.getByRole("button", { name: "New list" }).first().click();
    await page.getByRole("button", { name: "Dictate" }).click();
    await expect
      .element(page.getByRole("textbox", { name: "Description" }))
      .toHaveAttribute("placeholder", "Listening…");
    await page.getByRole("button", { name: "Name it" }).click();
    await expect.element(page.getByRole("textbox", { name: "Name", exact: true })).toBeVisible();
    expect(state.speech.read()).toEqual([
      { call: "listen", language: "en", locale: "en-US" },
      { call: "cancel" },
    ]);
  });

  test("stops listening when the dialog closes", async () => {
    open("/");
    await page.getByRole("button", { name: "New list" }).first().click();
    await page.getByRole("button", { name: "Dictate" }).click();
    await expect.element(page.getByRole("button", { name: "Stop dictating" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect
      .element(page.getByRole("textbox", { name: "Description" }))
      .not.toBeInTheDocument();
    await expect
      .poll(() => state.speech.read())
      .toEqual([{ call: "listen", language: "en", locale: "en-US" }, { call: "cancel" }]);
  });

  test("says plainly when the microphone isn't allowed", async () => {
    open("/", { speech: { reply: { error: "permission_denied" } } });
    await page.getByRole("button", { name: "New list" }).first().click();
    await page.getByRole("button", { name: "Dictate" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Allow the microphone to dictate.");
    await page.getByRole("textbox", { name: "Description" }).fill("Packing");
    expect(page.getByRole("alert").query()).toBeNull();
  });

  test("shows the description being read while Tastik makes the list, with nothing to press twice", async () => {
    let release: () => void = () => undefined;
    const client = open("/", {
      before: (local) => {
        local.ai.answer(beachWeekend);
        release = local.holdNext("describeList");
      },
    });
    await describeList("Packing for a beach weekend");
    await expect.element(page.getByText("Packing for a beach weekend")).toBeVisible();
    await expect
      .element(page.getByRole("progressbar", { name: "Making your list" }))
      .toBeInTheDocument();
    await expect.element(page.getByText("Thinking of the items")).toBeVisible();
    expect(page.getByRole("button", { name: "Create", exact: true }).query()).toBeNull();
    expect(document.documentElement.scrollWidth).toBe(320);
    release();
    await expect.element(heading()).toHaveTextContent("Beach weekend");
    expect(await client.listLists()).toHaveLength(1);
  });
});

const english = {
  newList: "New list",
  describe: "Describe it",
  description: "Description",
  create: "Create",
};
