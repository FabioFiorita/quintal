import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { browserSpeech } from "../../integrations/speech.ts";
import { useTestApp } from "../../testing.tsx";

class BrowserRecognizer {
  start() {}
  stop() {}
  abort() {}
}

describe.each([1280, 320])("dictation in quick add at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const field = (name: string) => page.getByRole("textbox", { name });

  async function openTrip(options: Omit<NonNullable<Parameters<typeof open>[1]>, "lists"> = {}) {
    const client = open("/", { ...options, lists: [{ name: "Trip", kind: "simple" }] });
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
    expect(document.documentElement.scrollWidth).toBe(width);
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

  test("says plainly when the microphone isn't allowed", async () => {
    await openTrip({ speech: { reply: { error: "permission_denied" } } });
    await page.getByRole("button", { name: "Dictate" }).click();
    await expect
      .element(page.getByRole("main").getByRole("alert"))
      .toHaveTextContent("Allow the microphone to dictate.");
    await field("New item").fill("Sunscreen");
    expect(page.getByRole("main").getByRole("alert").query()).toBeNull();
  });

  test("hides the mic where the browser can't recognize speech", async () => {
    await openTrip({ speech: { supported: false } });
    await expect.element(field("New item")).toBeVisible();
    expect(page.getByRole("button", { name: "Dictate" }).query()).toBeNull();
  });

  test("hides the mic in the desktop app, whose browser has no speech service", async () => {
    await openTrip({
      speech: browserSpeech({
        tastikDesktop: {},
        webkitSpeechRecognition: BrowserRecognizer as never,
      }),
    });
    await expect.element(field("New item")).toBeVisible();
    expect(page.getByRole("button", { name: "Dictate" }).query()).toBeNull();
  });

  test("speaks Brazilian Portuguese", async () => {
    await openTrip({ locale: "pt-BR", speech: { reply: { error: "no_speech" } } });
    await page.getByRole("button", { name: "Ditar" }).click();
    await expect
      .element(page.getByRole("main").getByRole("alert"))
      .toHaveTextContent("O Tastik não ouviu nada. Tente de novo.");
    expect(state.speech.read()).toEqual([{ call: "listen", language: "pt-BR", locale: "pt-BR" }]);
  });
});
