import { createLocalTastikClient, createLocalTastikWorld } from "@tastik/client/local";
import { localPassword } from "@quintal/auth/client/local";
import { tastikOnboarding } from "@tastik/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { openAccountMenu, useTestApp } from "../../testing.tsx";

const flow = "tastik_first_run";
const answers = tastikOnboarding.steps.flatMap((step) =>
  step.kind === "question" && step.id !== "found_us" ? step.options : [],
);

const words = {
  en: {
    promise: "Every list in one place",
    demo: "Try your Habits list",
    demoLead: "Tick an item or change a count.",
    nudge: "Try it once to continue.",
    more: "Glasses of water, more",
    tried: "1 of 3 done",
    listsMost: "What will your first list be?",
    listsMostLead: "Tastik sets it up for you.",
    counts: "Counts and habits",
    sharesWith: "Who else will use it?",
    sharesWithLead: "People you invite edit for free.",
    team: "Friends or a small team",
    inTheWay: "What gets in the way today?",
    inTheWayPick: "Not knowing who's doing what",
    justMe: "Just me",
    foundUs: "How did you find Tastik?",
    foundUsLead: "Tastik is made by one person, so this really helps.",
    instagram: "Instagram",
    settingUp: "Setting up your Habits list",
    secondItem: "Pages read",
    reveal: "Your Habits list",
    revealLead: "Change anything now or later.",
    listName: "List name",
    listValue: "Habits",
    firstItem: "Glasses of water",
    removeWalks: "Remove Walks",
    add: "Add an item",
    saveList: "Save my list",
    smartAdd: "Add anything. Type a few things at once and Smart Add splits them.",
    typed: "Pages of the Bia book",
    added: "Stretch",
    team_line: "Share it with friends or your team, and everyone sees every change.",
    just_me_line: "Just for you, on all your devices.",
    missing: "Pick one to go on.",
    position: "Step 2 of 10",
    start: "Get started",
    signIn: "I already have an account",
    save: "Save your list",
    saveLead: "Create your account to keep it on your iPhone, iPad, Mac and the web.",
    helps: "How Tastik helps with what you picked",
    helpLine: "Everyone sees each change as it happens",
    create: "Create account",
    checkEmail: "Check your email",
    confirmPosition: "Step 10 of 11",
    plansPosition: "Step 10 of 10",
    paywall: "Subscribe to keep your lists",
    yearly: "a year",
    subscribe: "Subscribe",
    continue: "Continue",
    back: "Back",
  },
  "pt-BR": {
    promise: "Todas as suas listas num só lugar",
    demo: "Experimente sua lista de Hábitos",
    demoLead: "Marque um item ou mude uma contagem.",
    nudge: "Experimente uma vez para continuar.",
    more: "Copos de água, mais",
    tried: "Progresso: 1 de 3",
    listsMost: "Qual vai ser sua primeira lista?",
    listsMostLead: "O Tastik monta para você.",
    counts: "Contagens e hábitos",
    sharesWith: "Quem mais vai usar?",
    sharesWithLead: "Quem você convidar edita de graça.",
    team: "Amigos ou uma equipe pequena",
    inTheWay: "O que atrapalha hoje?",
    inTheWayPick: "Não saber quem está fazendo o quê",
    justMe: "Só eu",
    foundUs: "Como você conheceu o Tastik?",
    foundUsLead: "O Tastik é feito por uma pessoa só, então isso ajuda muito.",
    instagram: "Instagram",
    settingUp: "Preparando sua lista de Hábitos",
    secondItem: "Páginas lidas",
    reveal: "Sua lista de Hábitos",
    revealLead: "Mude o que quiser agora ou depois.",
    listName: "Nome da lista",
    listValue: "Hábitos",
    firstItem: "Copos de água",
    removeWalks: "Remover Caminhadas",
    add: "Adicionar item",
    saveList: "Salvar minha lista",
    smartAdd: "Adicione qualquer coisa. Digite várias de uma vez e a adição inteligente separa.",
    typed: "Páginas do livro da Bia",
    added: "Alongar",
    team_line: "Divida com amigos ou sua equipe, e todo mundo vê cada mudança.",
    just_me_line: "Só para você, em todos os seus aparelhos.",
    missing: "Escolha uma opção para continuar.",
    position: "Etapa 2 de 10",
    start: "Começar",
    signIn: "Já tenho conta",
    save: "Salve sua lista",
    saveLead: "Crie sua conta para ter a lista no iPhone, iPad, Mac e na web.",
    helps: "Como o Tastik ajuda no que você escolheu",
    helpLine: "Todo mundo vê cada mudança na hora",
    create: "Criar conta",
    checkEmail: "Confirme seu e-mail",
    confirmPosition: "Etapa 10 de 11",
    plansPosition: "Etapa 10 de 10",
    paywall: "Assine para guardar suas listas",
    yearly: "por ano",
    subscribe: "Assinar",
    continue: "Continuar",
    back: "Voltar",
  },
} as const;

function viewed(step: string, kind: string, position: number) {
  return {
    event: "onboarding_step_viewed",
    properties: { flow, step, kind, position, step_count: 11 },
  };
}

function answered(step: string, answer?: string) {
  return {
    event: "onboarding_question_answered",
    properties: { flow, step, ...(answer ? { answer } : {}) },
  };
}

const atAccount = {
  step: "save_list",
  answers: {
    lists_most: ["packing"],
    shares_with: ["just_me"],
    gets_in_way: [],
    found_us: ["google"],
  },
} as const;

describe.each([1280, 320])("onboarding at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const radio = (name: string) => page.getByRole("radio", { name, exact: true });
  const onboardingEvents = () =>
    state.analytics.read().filter((entry) => entry.event.startsWith("onboarding_"));

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function walkToAccount(w: (typeof words)["en" | "pt-BR"]) {
    await button(w.start).click();
    await radio(w.counts).click();
    await button(w.continue).click();
    await page.getByRole("checkbox", { name: w.firstItem }).click();
    await button(w.continue).click();
    await radio(w.team).click();
    await button(w.continue).click();
    await button(w.continue).click();
    await radio(w.instagram).click();
    await button(w.continue).click();
    await vi.advanceTimersByTimeAsync(2400);
    await button(w.continue).click();
    await expect.element(page.getByRole("textbox", { name: w.listName })).toHaveValue(w.listValue);
    await button(w.saveList).click();
    await expect.element(heading()).toHaveTextContent(w.save);
  }

  test.each(["en", "pt-BR"] as const)(
    "in %s, someone new walks from the welcome to the account, confirms the email, then buys signed in, and the funnel sees only how they found Tastik, never another answer or the email",
    async (locale) => {
      const w = words[locale];
      const client = open("/", { signedOut: true, subscribed: false, locale });

      await expect.element(heading()).toHaveTextContent(w.promise);
      await expect.element(page.getByRole("progressbar")).not.toBeInTheDocument();
      await expect.element(button(w.signIn)).toBeVisible();
      expect(document.documentElement.scrollWidth).toBe(width);
      await button(w.start).click();

      await expect.element(heading()).toHaveTextContent(w.listsMost);
      await expect
        .element(page.getByRole("progressbar"))
        .toHaveAttribute("aria-valuetext", w.position);
      await expect.element(page.getByText(w.listsMostLead)).toBeVisible();
      await button(w.continue).click();
      await expect.element(page.getByRole("alert")).toHaveTextContent(w.missing);
      await radio(w.counts).click();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.demo);
      await expect.element(page.getByText(w.demoLead)).toBeVisible();
      await button(w.continue).click();
      await expect.element(page.getByRole("alert")).toHaveTextContent(w.nudge);
      await page.getByRole("checkbox", { name: w.firstItem }).click();
      await expect.element(page.getByRole("checkbox", { name: w.firstItem })).toBeChecked();
      await expect.element(page.getByText(w.tried)).toBeVisible();
      await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
      await button(w.more).click();
      await expect
        .element(page.getByLabelText(w.firstItem, { exact: true }).last())
        .toHaveTextContent("7");
      expect(document.documentElement.scrollWidth).toBe(width);
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.sharesWith);
      await expect.element(page.getByText(w.sharesWithLead)).toBeVisible();
      await radio(w.team).click();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.inTheWay);
      await page.getByRole("checkbox", { name: w.inTheWayPick }).click();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.foundUs);
      await expect.element(page.getByText(w.foundUsLead)).toBeVisible();
      await radio(w.instagram).click();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.settingUp);
      await expect.element(page.getByText(w.helps)).toBeVisible();
      const settingUpItem = (name: string) => page.getByText(name, { exact: true });
      await expect.element(settingUpItem(w.firstItem)).not.toBeVisible();
      await vi.advanceTimersByTimeAsync(600);
      await expect.element(settingUpItem(w.firstItem)).toBeVisible();
      const firstRow = settingUpItem(w.firstItem).element().closest("li");
      expect(firstRow?.textContent).toBe(`${w.firstItem}6`);
      expect(firstRow?.hasAttribute("data-done")).toBe(false);
      await expect.element(settingUpItem(w.secondItem)).not.toBeVisible();
      await vi.advanceTimersByTimeAsync(600);
      await expect.element(settingUpItem(w.secondItem)).toBeVisible();
      await expect.element(page.getByText(w.helpLine)).not.toBeInTheDocument();
      await expect.element(button(w.continue)).not.toBeInTheDocument();
      await vi.advanceTimersByTimeAsync(1200);
      await expect.element(page.getByText(w.helpLine)).toBeVisible();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.reveal);
      await expect.element(page.getByText(w.revealLead)).toBeVisible();
      await expect
        .element(page.getByRole("textbox", { name: w.listName }))
        .toHaveValue(w.listValue);
      await expect.element(page.getByRole("textbox", { name: "Item 1" })).toHaveValue(w.firstItem);
      await page.getByRole("textbox", { name: "Item 2" }).fill(w.typed);
      await button(w.removeWalks).click();
      await button(w.add).click();
      await expect.element(page.getByRole("textbox", { name: "Item 3" })).toHaveFocus();
      await page.getByRole("textbox", { name: "Item 3" }).fill(w.added);
      await expect.element(page.getByText(w.team_line)).toBeVisible();
      expect(document.documentElement.scrollWidth).toBe(width);
      await expect.element(button(w.continue)).not.toBeInTheDocument();
      await button(w.saveList).click();
      expect(await state.starterList.saved()).toMatchObject({
        name: w.listValue,
        kind: "stepper",
        items: [{ name: w.firstItem, count: 6 }, { name: w.typed, count: 20 }, { name: w.added }],
      });

      await expect.element(heading()).toHaveTextContent(w.save);
      await expect.element(page.getByText(w.saveLead)).toBeVisible();
      await expect.element(page.getByText(w.helps)).not.toBeInTheDocument();
      expect(document.documentElement.scrollWidth).toBe(width);
      expect(state.purchases.read()).toEqual([]);
      await page
        .getByRole("textbox", { name: locale === "en" ? "Email" : "E-mail" })
        .fill("ana@example.com");
      await page.getByLabelText(locale === "en" ? "Password" : "Senha").fill(localPassword);
      await button(w.create).click();

      await expect.element(heading()).toHaveTextContent(w.checkEmail);
      await expect
        .element(page.getByRole("progressbar"))
        .toHaveAttribute("aria-valuetext", w.confirmPosition);
      expect(state.router.router.state.location.pathname).toBe("/welcome");
      expect(await state.onboarding.saved()).toMatchObject({
        step: "confirm_email",
        method: "email",
      });
      expect(document.documentElement.scrollWidth).toBe(width);
      await client.openLink(client.lastEmail("ana@example.com", "verify_email")!.link);
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
      await expect.element(heading()).toHaveTextContent(w.paywall);
      await expect
        .element(page.getByRole("progressbar"))
        .toHaveAttribute("aria-valuetext", w.plansPosition);
      expect(await state.onboarding.saved()).toMatchObject({ step: "paywall" });

      const toPaywall = [
        { event: "onboarding_started", properties: { flow, step_count: 11 } },
        viewed("promise", "promise", 1),
        viewed("lists_most", "question", 2),
        answered("lists_most"),
        viewed("demo", "demo", 3),
        viewed("shares_with", "question", 4),
        answered("shares_with"),
        viewed("gets_in_way", "question", 5),
        answered("gets_in_way"),
        viewed("found_us", "question", 6),
        answered("found_us", "instagram"),
        viewed("setting_up", "progress", 7),
        viewed("starter_list", "reveal", 8),
        viewed("save_list", "account", 9),
        {
          event: "onboarding_account_completed",
          properties: { flow, step: "save_list", method: "email" },
        },
        viewed("confirm_email", "confirm", 10),
        viewed("paywall", "paywall", 11),
      ];
      expect(onboardingEvents()).toEqual(toPaywall);

      await page
        .getByRole("listitem")
        .filter({ hasText: w.yearly })
        .getByRole("button", { name: w.subscribe })
        .click();
      await expect.element(heading()).toHaveTextContent(w.listValue);
      await expect.element(page.getByText(w.smartAdd)).toBeVisible();
      expect((await client.listLists()).map((list) => list.name)).toEqual([w.listValue]);
      const account = await client.session();
      expect(state.purchases.read()).toEqual([
        { user: expect.stringContaining(account!.account.id), planId: "$rc_annual" },
      ]);
      expect(await state.onboarding.saved()).toBeNull();
      expect(onboardingEvents()).toEqual([
        ...toPaywall,
        { event: "onboarding_completed", properties: { flow } },
      ]);
      const events = state.analytics.read().map((entry) => entry.event);
      expect(events.indexOf("purchase_completed")).toBeGreaterThan(-1);
      expect(events.indexOf("purchase_completed")).toBeLessThan(
        events.indexOf("onboarding_completed"),
      );

      const sent = JSON.stringify(state.analytics.read());
      expect(answers.filter((answer) => sent.includes(answer))).toEqual([]);
      expect(state.analytics.read().filter((entry) => "answer" in entry.properties)).toEqual([
        answered("found_us", "instagram"),
      ]);
      expect(sent).not.toContain("ana@example.com");
      expect(sent).not.toContain(w.typed);
      expect(JSON.stringify(state.errors.read())).not.toContain(w.typed);
    },
  );

  test("each answer shows its picture as on the phone, a picked answer's picture takes the picked colour, and How did you find Tastik shows none", async () => {
    const w = words.en;
    open("/", { signedOut: true, subscribed: false });
    const colour = (answer: string) =>
      getComputedStyle(
        page.getByText(answer, { exact: true }).element().closest("label")!.querySelector("svg")!,
      ).color;
    const cards = (role: "radio" | "checkbox") =>
      page
        .getByRole(role)
        .elements()
        .map((control) => control.closest("label")?.querySelector("svg"));

    await button(w.start).click();
    await expect.element(heading()).toHaveTextContent(w.listsMost);
    expect(cards("radio")).toHaveLength(5);
    expect(cards("radio").every(Boolean)).toBe(true);
    await radio(w.counts).click();
    await button(w.continue).click();
    await page.getByRole("checkbox", { name: w.firstItem }).click();
    await button(w.continue).click();

    await expect.element(heading()).toHaveTextContent(w.sharesWith);
    expect(cards("radio")).toHaveLength(3);
    expect(cards("radio").every(Boolean)).toBe(true);
    const unpicked = colour(w.team);
    expect(colour(w.justMe)).toBe(unpicked);
    await radio(w.team).click();
    await expect.poll(() => colour(w.team)).not.toBe(unpicked);
    expect(colour(w.justMe)).toBe(unpicked);
    await button(w.continue).click();

    await expect.element(heading()).toHaveTextContent(w.inTheWay);
    expect(cards("checkbox")).toHaveLength(6);
    expect(cards("checkbox").every(Boolean)).toBe(true);
    await page.getByRole("checkbox", { name: w.inTheWayPick }).click();
    await expect.poll(() => colour(w.inTheWayPick)).not.toBe(unpicked);
    await expect
      .element(page.getByRole("checkbox", { checked: true }))
      .toHaveAccessibleName(`${w.inTheWayPick} ${w.helpLine}`);
    await button(w.continue).click();

    await expect.element(heading()).toHaveTextContent(w.foundUs);
    expect(cards("radio").length).toBeGreaterThan(0);
    expect(cards("radio").some(Boolean)).toBe(false);
  });

  test("quitting at the account step reopens there, and the funnel counts one start", async () => {
    open("/", { signedOut: true, subscribed: false });
    await walkToAccount(words.en);

    open("/", { signedOut: true, subscribed: false });
    await expect.element(heading()).toHaveTextContent("Save your list");
    await page.getByRole("button", { name: "Back" }).click();
    await expect.element(page.getByText("Groceries")).not.toBeInTheDocument();
    await expect.element(page.getByRole("textbox", { name: "List name" })).toHaveValue("Habits");
    expect(onboardingEvents().filter((entry) => entry.event === "onboarding_started")).toHaveLength(
      1,
    );
  });

  test("signing in at the account step, as on the phone, reports it as email and goes on to the paywall", async () => {
    open("/", { signedOut: true, subscribed: false, onboardingLeftAt: atAccount });
    await expect.element(heading()).toHaveTextContent("Save your list");
    await button("I already have an account").click();
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill(localPassword);
    await button("Sign in").click();
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
    expect(onboardingEvents()).toContainEqual({
      event: "onboarding_account_completed",
      properties: { flow, step: "save_list", method: "email" },
    });
  });

  test("trying one list doesn't count for the list picked after going back, and setting up shows the picked list as it started", async () => {
    open("/", { signedOut: true, subscribed: false });
    await button("Get started").click();
    await radio("Counts and habits").click();
    await button("Continue").click();
    await page.getByRole("checkbox", { name: "Glasses of water" }).click();
    await button("Back").click();
    await radio("Home projects").click();
    await button("Continue").click();
    await expect.element(heading()).toHaveTextContent("Try your Home projects list");
    await button("Continue").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Try it once to continue.");
    await button("Fix the shelf: Doing. Move to Done").click();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    await button("Continue").click();
    await expect.element(heading()).toHaveTextContent("Who else will use it?");
    await radio("Just me").click();
    await button("Continue").click();
    await button("Continue").click();
    await radio("Google").click();
    await button("Continue").click();
    await expect.element(heading()).toHaveTextContent("Setting up your Home projects list");
    await vi.advanceTimersByTimeAsync(1200);
    await expect.element(page.getByText("Fix the shelf", { exact: true })).toBeVisible();
    const shelf = page.getByText("Fix the shelf", { exact: true }).element().closest("li");
    expect(shelf?.textContent).toBe("Fix the shelfDoing");
    expect(shelf?.querySelector("button")).toBeNull();
  });

  test("coming back from Apple or Google with a new account goes on to the paywall", async () => {
    open("/", {
      subscribed: false,
      onboardingLeftAt: { ...atAccount, method: "google" },
    });
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
    expect(onboardingEvents()).toEqual([
      viewed("save_list", "account", 9),
      {
        event: "onboarding_account_completed",
        properties: { flow, step: "save_list", method: "google" },
      },
      viewed("paywall", "paywall", 11),
    ]);
  });

  test.each([
    ["in the page", undefined],
    ["in the browser, on the desktop", "https://dev.tastik.fabiofiorita.com/app/subscribe"],
  ])(
    "at the paywall step, the plans carry the full step bar, and a subscription found by checking again %s finishes the first run and opens the lists",
    async (_, checkout) => {
      const client = open("/", {
        subscribed: false,
        checkout,
        onboardingLeftAt: { ...atAccount, step: "paywall" },
      });
      await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
      const plans = page.getByRole("region", { name: "Subscribe to keep your lists" });
      const bar = plans.getByRole("progressbar");
      await expect.element(bar).toHaveAttribute("aria-valuetext", "Step 10 of 10");
      expect(
        bar.element().getBoundingClientRect().width,
        "the bar spans the plans",
      ).toBeGreaterThan(plans.element().getBoundingClientRect().width / 2);
      client.subscribe();
      await button("I already subscribed").click();
      await expect.element(heading()).toHaveTextContent("Your lists");
      expect(await state.onboarding.saved()).toBeNull();
      const events = state.analytics.read().map((entry) => entry.event);
      expect(events.filter((event) => event === "onboarding_completed")).toHaveLength(1);
      expect(events.indexOf("subscription_checked")).toBeGreaterThan(-1);
      expect(events.indexOf("subscription_checked")).toBeLessThan(
        events.indexOf("onboarding_completed"),
      );
    },
  );

  test("an account that already exists, signed in at the account step, opens what it has", async () => {
    open("/", { subscribed: true, onboardingLeftAt: atAccount });
    await expect.element(heading()).toHaveTextContent("Your lists");
    open("/welcome", { subscribed: true, onboardingLeftAt: atAccount });
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test.each([
    ["with a subscription opens the lists", true, "Your lists"],
    ["without one opens the paywall", false, "Subscribe to keep your lists"],
  ])(
    "signing in from the welcome's second button %s, without a question",
    async (_, subscribed, landing) => {
      open("/", { signedOut: true, subscribed });
      await expect.element(heading()).toHaveTextContent("Every list in one place");
      await button("I already have an account").click();
      await expect.element(heading()).toHaveTextContent("Sign in");
      await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
      await page.getByLabelText("Password").fill(localPassword);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect.element(heading()).toHaveTextContent(landing);
      expect(onboardingEvents().map((entry) => entry.event)).toEqual([
        "onboarding_started",
        "onboarding_step_viewed",
      ]);
    },
  );

  test("an invited person signing in from the welcome's second button opens the invitation, without a question or the paywall", async () => {
    const world = createLocalTastikWorld();
    const ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
    const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.invite(list.id, { email: "bea@example.com" });
    open("/", { world, account: "bea@example.com", signedOut: true, subscribed: false });
    await button("I already have an account").click();
    await page.getByRole("textbox", { name: "Email" }).fill("bea@example.com");
    await page.getByLabelText("Password").fill(localPassword);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect.element(page.getByRole("button", { name: "Accept Groceries" })).toBeVisible();
    expect(onboardingEvents().map((entry) => entry.event)).toEqual([
      "onboarding_started",
      "onboarding_step_viewed",
    ]);
  });

  test("an invited account signing in at the account step opens the invitation, not the paywall", async () => {
    const world = createLocalTastikWorld();
    const ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
    const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.invite(list.id, { email: "bea@example.com" });
    open("/", {
      world,
      account: "bea@example.com",
      signedOut: true,
      subscribed: false,
      onboardingLeftAt: atAccount,
    });
    await expect.element(heading()).toHaveTextContent("Save your list");
    await button("I already have an account").click();
    await page.getByRole("textbox", { name: "Email" }).fill("bea@example.com");
    await page.getByLabelText("Password").fill(localPassword);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect.element(page.getByRole("button", { name: "Accept Groceries" })).toBeVisible();
    expect(page.getByRole("heading", { name: "Subscribe to keep your lists" }).query()).toBeNull();
  });

  test("an invited person with no account creates one at the account step and opens the invitation", async () => {
    const world = createLocalTastikWorld();
    const ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
    const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.invite(list.id, { email: "cleo@example.com" });
    const client = open("/", {
      world,
      signedOut: true,
      subscribed: false,
      onboardingLeftAt: atAccount,
    });
    await expect.element(heading()).toHaveTextContent("Save your list");
    await page.getByRole("textbox", { name: "Email" }).fill("cleo@example.com");
    await page.getByLabelText("Password").fill(localPassword);
    await button("Create account").click();
    await expect.element(heading()).toHaveTextContent("Check your email");
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Step 10 of 11");
    await client.openLink(client.lastEmail("cleo@example.com", "verify_email")!.link);
    await button("I've confirmed").click();
    await expect.element(page.getByRole("button", { name: "Accept Groceries" })).toBeVisible();
    expect(page.getByRole("heading", { name: "Subscribe to keep your lists" }).query()).toBeNull();
    expect(onboardingEvents()).not.toContainEqual(viewed("paywall", "paywall", 11));
  });

  test.each(["save_list", "confirm_email"])(
    "signed up but not confirmed yet, a browser left at %s reopens on Check your email as one of the first run's steps, with no account menu",
    async (step) => {
      open("/", {
        signedOut: true,
        subscribed: false,
        onboardingLeftAt: { ...atAccount, step },
        before: (client) =>
          void client.signUp({ email: "ana@example.com", password: localPassword }),
      });
      await expect.element(heading()).toHaveTextContent("Check your email");
      await expect
        .element(page.getByRole("progressbar"))
        .toHaveAttribute("aria-valuetext", "Step 10 of 11");
      expect(state.router.router.state.location.pathname).toBe("/welcome");
      expect(page.getByRole("button", { name: /^Your account:/ }).elements()).toEqual([]);
    },
  );

  test("Use a different email on Check your email goes back to the account step, keeping the answers and the list", async () => {
    const client = open("/", { signedOut: true, subscribed: false });
    await walkToAccount(words.en);
    await page.getByRole("textbox", { name: "Email" }).fill("ana@exmaple.com");
    await page.getByLabelText("Password").fill(localPassword);
    await button("Create account").click();
    await expect.element(heading()).toHaveTextContent("Check your email");
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Step 10 of 11");

    await page.getByRole("button", { name: "Use a different email" }).click();
    await expect.element(heading()).toHaveTextContent("Save your list");
    expect(await client.session()).toBeNull();
    expect(await state.onboarding.saved()).toMatchObject({
      answers: { lists_most: ["counts"], found_us: ["instagram"] },
    });
    expect(await state.starterList.saved()).not.toBeNull();
  });

  test("signing out of the app returns to the welcome, and the next person starts with no answers", async () => {
    const client = open("/", { onboardingLeftAt: atAccount });
    await expect.element(heading()).toHaveTextContent("Your lists");
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect.element(heading()).toHaveTextContent("Every list in one place");
    expect(await client.session()).toBeNull();
    expect(await state.onboarding.saved()).toBeNull();
    await button("Get started").click();
    await button("Continue").click();
    await expect.element(radio("Counts and habits")).not.toBeChecked();
  });

  test("an account with lists or a subscription never sees it", async () => {
    open("/", {
      subscribed: false,
      onboardingLeftAt: atAccount,
      lists: [{ name: "Packing", kind: "simple" }],
    });
    await expect.element(heading()).toHaveTextContent(width >= 768 ? "Packing" : "Your lists");
    open("/welcome", { onboardingLeftAt: atAccount });
    await expect.element(heading()).toHaveTextContent("Your lists");
    expect(state.analytics.read()).not.toContainEqual(
      expect.objectContaining({ event: "onboarding_started" }),
    );
  });
});
