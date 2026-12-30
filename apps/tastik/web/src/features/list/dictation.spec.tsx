import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe("dictation in quick add", () => {
  const { state, open } = useTestApp(320);
  const field = (name: string) => page.getByRole("textbox", { name });

  async function openTrip(options: Omit<NonNullable<Parameters<typeof open>[1]>, "lists"> = {}) {
    const client = await open("/", { ...options, lists: [{ name: "Trip", kind: "simple" }] });
    const [summary] = await client.listLists();
    await state.router.router.navigate({
      to: "/lists/$listId",
      params: { listId: summary?.id ?? "" },
    });
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Trip");
    return client;
  }

  test("fills quick add with what was said, in the app's language", async () => {
    await openTrip({ speech: { reply: { transcript: "milk" } } });
    await page.getByRole("button", { name: "Dictate" }).click();
    await expect.element(field("New item")).toHaveValue("milk");
    await expect.element(page.getByRole("button", { name: "Dictate" })).toBeVisible();
    expect(state.speech.read()).toEqual([{ call: "listen", language: "en", locale: "en-US" }]);
    expect(document.documentElement.scrollWidth).toBe(320);
  });

  test("shows that it's listening and keeps what was heard when stopped", async () => {
    await openTrip();
    await field("New item").fill("Oat");
    await page.getByRole("button", { name: "Dictate" }).click();
    await expect.element(field("New item")).toHaveAttribute("placeholder", "Listening…");
    state.speech.hear("milk", false);
    await expect.element(field("New item")).toHaveValue("Oat milk");
    await page.getByRole("button", { name: "Stop dictating" }).click();
    await expect.element(page.getByRole("button", { name: "Dictate" })).toBeVisible();
    await expect.element(field("New item")).toHaveValue("Oat milk");
    await field("New item").click();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText("Oat milk", { exact: true })).toBeVisible();
  });

  test("Escape puts back what was typed before dictating", async () => {
    await openTrip();
    await field("New item").fill("Oat");
    await page.getByRole("button", { name: "Dictate" }).click();
    state.speech.hear("milk", false);
    await expect.element(field("New item")).toHaveValue("Oat milk");
    await userEvent.keyboard("{Escape}");
    await expect.element(field("New item")).toHaveValue("Oat");
    await expect.element(page.getByRole("button", { name: "Dictate" })).toBeVisible();
  });
});
