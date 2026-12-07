import { tastikOnboarding } from "@tastik/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const flow = "tastik_first_run";
const answers = tastikOnboarding.steps.flatMap((step) =>
  step.kind === "question" ? step.options : [],
);

const words = {
  en: {
    promise: "Every list in one place",
    demo: "Try it right here",
    tick: "Sunscreen",
    more: "Bottles of water, more",
    count: "Bottles of water",
    move: "Book the hotel: To do. Move to Doing",
    doing: "Doing",
    listsMost: "What do you list most?",
    counts: "Counts and habits",
    sharesWith: "Do you share your lists?",
    team: "With a small team",
    justMe: "Just me",
    settingUp: "Setting up your first list",
    lines: ["Picking the right kind of list", "Adding a few items to start"],
    reveal: "Here's how your list could look",
    starter: ["Habits", "Stepper", "Glasses of water", "Pages read", "Walks"],
    team_line: "Share it with your team, and everyone sees every change.",
    just_me_line: "Just for you, on all your devices.",
    missing: "Pick one to go on.",
    position: "Step 1 of 6",
    paywall: "Subscribe to keep your lists",
    yearly: "a year",
    subscribe: "Subscribe",
    lists: "Your lists",
    continue: "Continue",
    back: "Back",
  },
  "pt-BR": {
    promise: "Todas as suas listas num só lugar",
    demo: "Experimente aqui",
    tick: "Protetor solar",
    more: "Garrafas de água, mais",
    count: "Garrafas de água",
    move: "Reservar o hotel: A fazer. Mover para Fazendo",
    doing: "Fazendo",
    listsMost: "Que tipo de lista você mais usa?",
    counts: "Contagens e hábitos",
    sharesWith: "Você divide suas listas?",
    team: "Com uma equipe pequena",
    justMe: "Só eu",
    settingUp: "Preparando sua primeira lista",
    lines: ["Escolhendo o tipo de lista certo", "Adicionando alguns itens para começar"],
    reveal: "Assim pode ficar sua lista",
    starter: ["Hábitos", "Contador", "Copos de água", "Páginas lidas", "Caminhadas"],
    team_line: "Divida com sua equipe, e todo mundo vê cada mudança.",
    just_me_line: "Só para você, em todos os seus aparelhos.",
    missing: "Escolha uma opção para continuar.",
    position: "Etapa 1 de 6",
    paywall: "Assine para guardar suas listas",
    yearly: "por ano",
    subscribe: "Assinar",
    lists: "Suas listas",
    continue: "Continuar",
    back: "Voltar",
  },
} as const;

function viewed(step: string, kind: string, position: number) {
  return {
    event: "onboarding_step_viewed",
    properties: { flow, step, kind, position, step_count: 7 },
  };
}

function answered(step: string) {
  return { event: "onboarding_question_answered", properties: { flow, step } };
}

describe.each([1280, 320])("onboarding at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const radio = (name: string) => page.getByRole("radio", { name, exact: true });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test.each(["en", "pt-BR"] as const)(
    "in %s, a new account walks from the promise to the paywall and the funnel never sees an answer",
    async (locale) => {
      const w = words[locale];
      open("/", { subscribed: false, locale, firstRunOnThisDevice: true });

      await expect.element(heading()).toHaveTextContent(w.promise);
      await expect
        .element(page.getByRole("progressbar"))
        .toHaveAttribute("aria-valuetext", w.position);
      expect(document.documentElement.scrollWidth).toBe(width);
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.demo);
      await page.getByRole("checkbox", { name: w.tick }).click();
      await expect.element(page.getByRole("checkbox", { name: w.tick })).toBeChecked();
      await button(w.more).click();
      await expect.element(page.getByLabelText(w.count, { exact: true })).toHaveTextContent("3");
      await button(w.move).click();
      await expect.element(page.getByText(w.doing, { exact: true })).toBeVisible();
      expect(document.documentElement.scrollWidth).toBe(width);
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.listsMost);
      await button(w.continue).click();
      await expect.element(page.getByRole("alert")).toHaveTextContent(w.missing);
      await radio(w.counts).click();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.sharesWith);
      await radio(w.team).click();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.settingUp);
      await expect.element(button(w.continue)).not.toBeInTheDocument();
      await vi.advanceTimersByTimeAsync(2400);
      for (const line of w.lines) await expect.element(page.getByText(line)).toBeVisible();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.reveal);
      for (const text of w.starter) {
        await expect.element(page.getByText(text, { exact: true })).toBeVisible();
      }
      await expect.element(page.getByText(w.team_line)).toBeVisible();
      expect(document.documentElement.scrollWidth).toBe(width);

      await button(w.back).click();
      await expect.element(heading()).toHaveTextContent(w.sharesWith);
      await expect.element(radio(w.team)).toBeChecked();
      await radio(w.justMe).click();
      await button(w.continue).click();
      await expect.element(heading()).toHaveTextContent(w.settingUp);
      await vi.advanceTimersByTimeAsync(2400);
      await button(w.continue).click();
      await expect.element(page.getByText(w.just_me_line)).toBeVisible();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.paywall);
      expect(await state.onboarding.finished()).toBe(true);
      const funnel = state.analytics.read();
      expect(funnel).toEqual([
        { event: "onboarding_started", properties: { flow, step_count: 7 } },
        viewed("promise", "promise", 1),
        { event: "screen_viewed", properties: { screen: "onboarding", locale } },
        viewed("demo", "demo", 2),
        viewed("lists_most", "question", 3),
        answered("lists_most"),
        viewed("shares_with", "question", 4),
        answered("shares_with"),
        viewed("setting_up", "progress", 5),
        viewed("starter_list", "reveal", 6),
        viewed("shares_with", "question", 4),
        answered("shares_with"),
        viewed("setting_up", "progress", 5),
        viewed("starter_list", "reveal", 6),
        viewed("paywall", "paywall", 7),
        { event: "onboarding_completed", properties: { flow } },
        { event: "screen_viewed", properties: { screen: "paywall", locale } },
      ]);
      const sent = JSON.stringify(funnel);
      expect(answers.filter((answer) => sent.includes(answer))).toEqual([]);

      await page
        .getByRole("listitem")
        .filter({ hasText: w.yearly })
        .getByRole("button", { name: w.subscribe })
        .click();
      await expect.element(heading()).toHaveTextContent(w.lists);
    },
  );

  test("once finished on this device, opening the app again goes straight to the paywall", async () => {
    open("/", { subscribed: false, firstRunOnThisDevice: true });
    await expect.element(heading()).toHaveTextContent("Every list in one place");
    await button("Continue").click();
    await button("Continue").click();
    await radio("Trips and packing").click();
    await button("Continue").click();
    await radio("With a partner or family").click();
    await button("Continue").click();
    await expect.element(heading()).toHaveTextContent("Setting up your first list");
    await vi.advanceTimersByTimeAsync(2400);
    await button("Continue").click();
    await expect.element(page.getByText("Trip packing")).toBeVisible();
    await expect.element(page.getByText("Passport")).toBeVisible();
    await button("Continue").click();
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");

    open("/", { subscribed: false });
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
    open("/welcome", { subscribed: false });
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
    expect(
      state.analytics.read().filter((entry) => entry.event === "onboarding_started"),
    ).toHaveLength(1);
  });

  test("leaving before the paywall shows the flow again next time", async () => {
    open("/", { subscribed: false, firstRunOnThisDevice: true });
    await button("Continue").click();
    await expect.element(heading()).toHaveTextContent("Try it right here");

    open("/", { subscribed: false });
    await expect.element(heading()).toHaveTextContent("Every list in one place");
  });

  test("someone in the wrong account can sign out from the flow", async () => {
    const client = open("/", { subscribed: false, firstRunOnThisDevice: true });
    await expect.element(heading()).toHaveTextContent("Every list in one place");
    await page.getByRole("button", { name: /^Your account/ }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect.element(heading()).toHaveTextContent("Sign in");
    expect(await client.session()).toBeNull();
  });

  test("an account with lists or a subscription never sees it", async () => {
    open("/", {
      subscribed: false,
      firstRunOnThisDevice: true,
      lists: [{ name: "Packing", kind: "simple" }],
    });
    await expect.element(heading()).toHaveTextContent(width >= 768 ? "Packing" : "Your lists");
    open("/welcome", { firstRunOnThisDevice: true });
    await expect.element(heading()).toHaveTextContent("Your lists");
    expect(state.analytics.read()).not.toContainEqual(
      expect.objectContaining({ event: "onboarding_started" }),
    );
  });
});
