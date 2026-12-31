import { sandboxPassword } from "@quintal/api/sandbox/address";
import { tastikOnboarding } from "@tastik/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { openAccountMenu, useTestApp } from "../../testing.tsx";

const flow = "tastik_first_run";
const answers = tastikOnboarding.steps.flatMap((step) =>
  step.kind === "question" && step.id !== "found_us" ? step.options : [],
);

const words = {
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

describe("onboarding", () => {
  const { state, open } = useTestApp(320);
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

  test("someone new walks from the welcome to the account, confirms the email, then buys signed in, and the funnel sees only how they found Tastik, never another answer or the email", async () => {
    const client = await open("/", { signedOut: true, subscribed: false, locale: "en" });

    await expect.element(heading()).toHaveTextContent(words.promise);
    await expect.element(page.getByRole("progressbar")).not.toBeInTheDocument();
    await expect.element(button(words.signIn)).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(320);
    await button(words.start).click();

    await expect.element(heading()).toHaveTextContent(words.listsMost);
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", words.position);
    await expect.element(page.getByText(words.listsMostLead)).toBeVisible();
    await button(words.continue).click();
    await expect.element(page.getByRole("alert")).toHaveTextContent(words.missing);
    await radio(words.counts).click();
    await button(words.continue).click();

    await expect.element(heading()).toHaveTextContent(words.demo);
    await expect.element(page.getByText(words.demoLead)).toBeVisible();
    await button(words.continue).click();
    await expect.element(page.getByRole("alert")).toHaveTextContent(words.nudge);
    await page.getByRole("checkbox", { name: words.firstItem }).click();
    await expect.element(page.getByRole("checkbox", { name: words.firstItem })).toBeChecked();
    await expect.element(page.getByText(words.tried)).toBeVisible();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    await button(words.more).click();
    await expect
      .element(page.getByLabelText(words.firstItem, { exact: true }).last())
      .toHaveTextContent("7");
    expect(document.documentElement.scrollWidth).toBe(320);
    await button(words.continue).click();

    await expect.element(heading()).toHaveTextContent(words.sharesWith);
    await expect.element(page.getByText(words.sharesWithLead)).toBeVisible();
    await radio(words.team).click();
    await button(words.continue).click();

    await expect.element(heading()).toHaveTextContent(words.inTheWay);
    await page.getByRole("checkbox", { name: words.inTheWayPick }).click();
    await button(words.continue).click();

    await expect.element(heading()).toHaveTextContent(words.foundUs);
    await expect.element(page.getByText(words.foundUsLead)).toBeVisible();
    await radio(words.instagram).click();
    await button(words.continue).click();

    await expect.element(heading()).toHaveTextContent(words.settingUp);
    await expect.element(page.getByText(words.helps)).toBeVisible();
    const settingUpItem = (name: string) => page.getByText(name, { exact: true });
    await expect.element(settingUpItem(words.firstItem)).not.toBeVisible();
    await vi.advanceTimersByTimeAsync(600);
    await expect.element(settingUpItem(words.firstItem)).toBeVisible();
    const firstRow = settingUpItem(words.firstItem).element().closest("li");
    expect(firstRow?.textContent).toBe(`${words.firstItem}6`);
    expect(firstRow?.hasAttribute("data-done")).toBe(false);
    await expect.element(settingUpItem(words.secondItem)).not.toBeVisible();
    await vi.advanceTimersByTimeAsync(600);
    await expect.element(settingUpItem(words.secondItem)).toBeVisible();
    await expect.element(page.getByText(words.helpLine)).not.toBeInTheDocument();
    await expect.element(button(words.continue)).not.toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(1200);
    await expect.element(page.getByText(words.helpLine)).toBeVisible();
    await button(words.continue).click();

    await expect.element(heading()).toHaveTextContent(words.reveal);
    await expect.element(page.getByText(words.revealLead)).toBeVisible();
    await expect
      .element(page.getByRole("textbox", { name: words.listName }))
      .toHaveValue(words.listValue);
    await expect
      .element(page.getByRole("textbox", { name: "Item 1" }))
      .toHaveValue(words.firstItem);
    await page.getByRole("textbox", { name: "Item 2" }).fill(words.typed);
    await button(words.removeWalks).click();
    await button(words.add).click();
    await expect.element(page.getByRole("textbox", { name: "Item 3" })).toHaveFocus();
    await page.getByRole("textbox", { name: "Item 3" }).fill(words.added);
    await expect.element(page.getByText(words.team_line)).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(320);
    await expect.element(button(words.continue)).not.toBeInTheDocument();
    await button(words.saveList).click();
    expect(await state.firstRun.starterList.saved()).toMatchObject({
      name: words.listValue,
      kind: "stepper",
      items: [
        { name: words.firstItem, count: 6 },
        { name: words.typed, count: 20 },
        { name: words.added },
      ],
    });

    await expect.element(heading()).toHaveTextContent(words.save);
    await expect.element(page.getByText(words.saveLead)).toBeVisible();
    await expect.element(page.getByText(words.helps)).not.toBeInTheDocument();
    expect(document.documentElement.scrollWidth).toBe(320);
    expect(state.purchases.read()).toEqual([]);
    await page.getByRole("textbox", { name: "Email" }).fill("ana@example.com");
    await page.getByLabelText("Password").fill(sandboxPassword);
    await button(words.create).click();

    await expect.element(heading()).toHaveTextContent(words.checkEmail);
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", words.confirmPosition);
    expect(state.router.router.state.location.pathname).toBe("/welcome");
    expect(await state.firstRun.onboarding.saved()).toMatchObject({
      step: "confirm_email",
      method: "email",
    });
    expect(document.documentElement.scrollWidth).toBe(320);
    await client.openLink((await client.lastEmail("ana@example.com", "verify_email"))!.link);
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    await expect.element(heading()).toHaveTextContent(words.paywall);
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", words.plansPosition);
    expect(await state.firstRun.onboarding.saved()).toMatchObject({ step: "paywall" });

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
      .filter({ hasText: words.yearly })
      .getByRole("button", { name: words.subscribe })
      .click();
    await expect.element(heading()).toHaveTextContent(words.listValue);
    await expect.element(page.getByText(words.smartAdd)).toBeVisible();
    expect((await client.listLists()).map((list) => list.name)).toEqual([words.listValue]);
    const account = await client.session();
    expect(state.purchases.read()).toEqual([
      { user: expect.stringContaining(account!.account.id), planId: "$rc_annual" },
    ]);
    expect(await state.firstRun.onboarding.saved()).toBeNull();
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
    expect(sent).not.toContain(words.typed);
    expect(JSON.stringify(state.errors.read())).not.toContain(words.typed);
  });

  test.each([
    ["in the page", undefined],
    ["in the browser, on the desktop", "https://preview.tastik.fabiofiorita.com/app/subscribe"],
  ])(
    "at the paywall step, the plans carry the full step bar, and a subscription found by checking again %s finishes the first run and opens the lists",
    async (_, checkout) => {
      const client = await open("/", {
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
      await client.subscribe();
      await button("I already subscribed").click();
      await expect.element(heading()).toHaveTextContent("Your lists");
      expect(await state.firstRun.onboarding.saved()).toBeNull();
      const events = state.analytics.read().map((entry) => entry.event);
      expect(events.filter((event) => event === "onboarding_completed")).toHaveLength(1);
      expect(events.indexOf("subscription_checked")).toBeGreaterThan(-1);
      expect(events.indexOf("subscription_checked")).toBeLessThan(
        events.indexOf("onboarding_completed"),
      );
    },
  );

  test.each([
    ["with a subscription opens the lists", true, "Your lists"],
    ["without one opens the paywall", false, "Subscribe to keep your lists"],
  ])(
    "signing in from the welcome's second button %s, without a question",
    async (_, subscribed, landing) => {
      await open("/", { signedOut: true, subscribed });
      await expect.element(heading()).toHaveTextContent("Every list in one place");
      await button("I already have an account").click();
      await expect.element(heading()).toHaveTextContent("Sign in");
      await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
      await page.getByLabelText("Password").fill(sandboxPassword);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect.element(heading()).toHaveTextContent(landing);
      expect(onboardingEvents().map((entry) => entry.event)).toEqual([
        "onboarding_started",
        "onboarding_step_viewed",
      ]);
    },
  );

  test("signing in during the first run asks an account with two-step sign-in for its code", async () => {
    const client = await open("/welcome", { signedOut: true, onboardingLeftAt: atAccount });
    await client.signIn({ email: "you@example.com", password: sandboxPassword });
    await client.setUpTwoFactor({ password: sandboxPassword });
    await client.confirmTwoFactor({ code: await client.authenticatorCode() });
    await client.signOut();
    await button("I already have an account").click();
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill(sandboxPassword);
    await button("Sign in").click();
    await page.getByRole("textbox", { name: "Code" }).fill(await client.authenticatorCode());
    await button("Continue").click();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("signing out of the app returns to the welcome, and the next person starts with no answers", async () => {
    const client = await open("/", { onboardingLeftAt: atAccount });
    await expect.element(heading()).toHaveTextContent("Your lists");
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect.element(heading()).toHaveTextContent("Every list in one place");
    expect(await client.session()).toBeNull();
    expect(await state.firstRun.onboarding.saved()).toBeNull();
    await button("Get started").click();
    await button("Continue").click();
    await expect.element(radio("Counts and habits")).not.toBeChecked();
  });

  test("an account with lists or a subscription never sees it", async () => {
    await open("/", {
      subscribed: false,
      onboardingLeftAt: atAccount,
      lists: [{ name: "Packing", kind: "simple" }],
    });
    await expect.element(heading()).toHaveTextContent("Your lists");
    await open("/welcome", { onboardingLeftAt: atAccount });
    await expect.element(heading()).toHaveTextContent("Your lists");
    expect(state.analytics.read()).not.toContainEqual(
      expect.objectContaining({ event: "onboarding_started" }),
    );
  });
});
