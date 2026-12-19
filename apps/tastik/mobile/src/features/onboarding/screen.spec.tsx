import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { localPassword } from "@quintal/auth/client/local";
import type { SavedJourney } from "@quintal/onboarding/contracts";
import {
  TastikApiError,
  tastikOnboarding,
  useSession,
  useSignIn,
  useSignOut,
} from "@tastik/client";
import { Pressable, Text } from "react-native";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { localPaywallLabels } from "../../integrations/purchases/local.ts";
import { useTestScreen } from "../../testing/screen.tsx";
import { EntryGate } from "../paywall/entry-gate.tsx";
import { useSavedOnboarding } from "./device.ts";
import { OnboardingScreen } from "./screen.tsx";

type Shown = Awaited<ReturnType<ReturnType<typeof useTestScreen>["show"]>>;

const flow = "tastik_first_run";
const answers = tastikOnboarding.steps.flatMap((step) =>
  step.kind === "question" && step.id !== "found_us" ? step.options : [],
);

const words = {
  en: {
    promise: "Every list in one place",
    demo: "Try your Shared costs list",
    demoLead: "Tick a cost to take it off the total.",
    dinner: "Dinner out",
    before: "Total 186.5",
    after: "Total 124.5",
    nudge: "Try it once to continue.",
    listsMost: "What will your first list be?",
    listsMostLead: "Tastik sets it up for you.",
    expenses: "Shared costs",
    sharesWith: "Who else will use it?",
    sharesWithLead: "People you invite edit for free.",
    family: "My family or the people I live with",
    inTheWay: "What gets in the way today?",
    inTheWayPicks: ["Losing count", "Adding up costs by hand"],
    foundUs: "How did you find Tastik?",
    foundUsLead: "Tastik is made by one person, so this really helps.",
    friend: "A friend or family member",
    settingUp: "Setting up your Shared costs list",
    reveal: "Your Shared costs list",
    revealLead: "Change anything now or later.",
    listName: "List name",
    listValue: "Shared costs",
    firstItem: "Groceries",
    removeGas: "Remove Gas",
    add: "Add an item",
    saveList: "Save my list",
    typed: "Pizza with Bia",
    rent: "Rent",
    shareLine:
      "Share it with your family or the people you live with, and everyone sees every change.",
    missing: "Pick one to go on.",
    position: "Step 2 of 10",
    start: "Get started",
    signIn: "I already have an account",
    save: "Save your list",
    saveLead: "Create your account to keep it on your iPhone, iPad, Mac and the web.",
    helps: "How Tastik helps with what you picked",
    helpLines: ["In count lists, + and − keep the count", "Shared costs lists add it up as you go"],
    email: "Email",
    password: "Password",
    create: "Create account",
    checkEmail: "Check your email",
    confirmed: "I've confirmed",
    notYet: "Not confirmed yet. Check your spam folder or resend the link.",
    confirmPosition: "Step 10 of 11",
    plansPosition: "Step 10 of 10",
    continue: "Continue",
    back: "Back",
  },
  "pt-BR": {
    promise: "Todas as suas listas num só lugar",
    demo: "Experimente sua lista de Contas divididas",
    demoLead: "Marque um gasto para tirá-lo do total.",
    dinner: "Jantar fora",
    before: "Total 186,50",
    after: "Total 124,50",
    nudge: "Experimente uma vez para continuar.",
    listsMost: "Qual vai ser sua primeira lista?",
    listsMostLead: "O Tastik monta para você.",
    expenses: "Contas divididas",
    sharesWith: "Quem mais vai usar?",
    sharesWithLead: "Quem você convidar edita de graça.",
    family: "Minha família ou quem mora comigo",
    inTheWay: "O que atrapalha hoje?",
    inTheWayPicks: ["Perder a conta", "Somar gastos na mão"],
    foundUs: "Como você conheceu o Tastik?",
    foundUsLead: "O Tastik é feito por uma pessoa só, então isso ajuda muito.",
    friend: "Amigo ou família",
    settingUp: "Preparando sua lista de Contas divididas",
    reveal: "Sua lista de Contas divididas",
    revealLead: "Mude o que quiser agora ou depois.",
    listName: "Nome da lista",
    listValue: "Contas divididas",
    firstItem: "Mercado",
    removeGas: "Remover Gasolina",
    add: "Adicionar item",
    saveList: "Salvar minha lista",
    typed: "Pizza com a Bia",
    rent: "Aluguel",
    shareLine: "Divida com sua família ou quem mora com você, e todo mundo vê cada mudança.",
    missing: "Escolha uma opção para continuar.",
    position: "Etapa 2 de 10",
    start: "Começar",
    signIn: "Já tenho conta",
    save: "Salve sua lista",
    saveLead: "Crie sua conta para ter a lista no iPhone, iPad, Mac e na web.",
    helps: "Como o Tastik ajuda no que você escolheu",
    helpLines: [
      "Nas listas de contagem, + e − guardam a conta",
      "Listas de contas divididas somam sozinhas",
    ],
    email: "E-mail",
    password: "Senha",
    create: "Criar conta",
    checkEmail: "Confirme seu e-mail",
    confirmed: "Já confirmei",
    notYet: "Ainda não confirmado. Veja o spam ou reenvie o link.",
    confirmPosition: "Etapa 10 de 11",
    plansPosition: "Etapa 10 de 10",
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

function WelcomeOrElsewhere() {
  const session = useSession();
  const signIn = useSignIn();
  return (
    <EntryGate
      signedIn={session.data != null}
      verified={session.data?.account.emailVerified === true}
    >
      {({ welcomes, firstScreen }) =>
        welcomes ? (
          <>
            <OnboardingScreen />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sign in as you"
              onPress={() => signIn.mutate({ email: "you@example.com", password: localPassword })}
            />
          </>
        ) : (
          <Text>{`Opened ${firstScreen}`}</Text>
        )
      }
    </EntryGate>
  );
}

function SignOutWatch() {
  useSession();
  const saved = useSavedOnboarding();
  const signOut = useSignOut();
  return (
    <>
      <Text>{`Saved: ${saved?.step ?? "nothing"}`}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        onPress={() => signOut.mutate()}
      />
    </>
  );
}

describe("onboarding on the phone", () => {
  const { show } = useTestScreen();
  const heading = () => page.getByRole("heading").first();
  const button = (name: string) => page.getByRole("button", { name, exact: true });

  beforeEach(() => {
    forgetRouterNavigations();
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test.each(["en", "pt-BR"] as const)(
    "in %s, walks from the welcome to the account, creates it by email, confirms it as a step and buys inside the first run, which completes it once, sending only how they found Tastik, never another answer or the email",
    async (locale) => {
      const w = words[locale];
      const { analytics, errors, onboarding, starterList, client, purchases } = await show(
        <OnboardingScreen />,
        {
          subscribed: false,
          signedOut: true,
          locale,
        },
      );

      await expect.element(heading()).toHaveTextContent(w.promise);
      await expect.element(page.getByRole("progressbar")).not.toBeInTheDocument();
      await expect.element(page.getByRole("button", { name: w.signIn })).toBeVisible();
      await button(w.start).click();

      await expect.element(heading()).toHaveTextContent(w.listsMost);
      await expect
        .element(page.getByRole("progressbar"))
        .toHaveAttribute("aria-valuetext", w.position);
      await expect.element(page.getByText(w.listsMostLead)).toBeVisible();
      await button(w.continue).click();
      await expect.element(page.getByRole("alert")).toHaveTextContent(w.missing);
      await button(w.expenses).click();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.demo);
      await expect.element(page.getByText(w.demoLead)).toBeVisible();
      await expect.element(page.getByText(w.before, { exact: true })).toBeVisible();
      await button(w.continue).click();
      await expect.element(page.getByRole("alert")).toHaveTextContent(w.nudge);
      const dinner = page.getByRole("checkbox", { name: w.dinner, exact: true });
      await dinner.click();
      await expect.element(dinner).toBeChecked();
      await expect.element(page.getByText(w.after, { exact: true })).toBeVisible();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.sharesWith);
      await button(w.back).click();
      await expect.element(heading()).toHaveTextContent(w.demo);
      await expect.element(dinner).toBeChecked();
      await button(w.back).click();
      await expect.element(button(w.expenses)).toHaveAttribute("aria-selected", "true");
      await button(w.continue).click();
      await button(w.continue).click();
      await expect.element(page.getByText(w.sharesWithLead)).toBeVisible();
      await button(w.family).click();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.inTheWay);
      for (const pick of w.inTheWayPicks) {
        await page.getByRole("checkbox", { name: pick, exact: true }).click();
      }
      for (const line of w.helpLines) await expect.element(page.getByText(line)).toBeVisible();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.foundUs);
      await expect.element(page.getByText(w.foundUsLead)).toBeVisible();
      await button(w.friend).click();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.settingUp);
      await expect.element(page.getByText(w.helps)).toBeVisible();
      await expect.element(button(w.continue)).not.toBeInTheDocument();
      await vi.advanceTimersByTimeAsync(2400);
      for (const line of w.helpLines) await expect.element(page.getByText(line)).toBeVisible();
      await button(w.continue).click();

      await expect.element(heading()).toHaveTextContent(w.reveal);
      await expect.element(page.getByText(w.revealLead)).toBeVisible();
      await expect
        .element(page.getByRole("textbox", { name: w.listName }))
        .toHaveValue(w.listValue);
      await expect.element(page.getByRole("textbox", { name: "Item 1" })).toHaveValue(w.firstItem);
      await page.getByRole("textbox", { name: "Item 2" }).fill(w.typed);
      await button(w.removeGas).click();
      await button(w.add).click();
      await page.getByRole("textbox", { name: "Item 3" }).fill(w.rent);
      await expect.element(page.getByText(w.shareLine)).toBeVisible();
      await expect.element(button(w.continue)).not.toBeInTheDocument();
      await button(w.saveList).click();
      expect(await starterList.saved()).toMatchObject({
        name: w.listValue,
        kind: "calculator",
        items: [
          { name: w.firstItem, amount: 84.5 },
          { name: w.typed, amount: 62 },
          { name: w.rent },
        ],
      });

      await expect.element(heading()).toHaveTextContent(w.save);
      await expect.element(page.getByText(w.saveLead)).toBeVisible();
      await expect.element(page.getByText(w.helps)).not.toBeInTheDocument();
      expect(button(w.create).elements()).toEqual([]);
      expect(await onboarding.saved()).toEqual({
        step: "save_list",
        answers: {
          lists_most: ["expenses"],
          shares_with: ["household"],
          gets_in_way: ["losing_count", "costs_by_hand"],
          found_us: ["friend_or_family"],
        },
      });
      await page.getByRole("textbox", { name: w.email }).fill("ana@example.com");
      await page.getByLabelText(w.password).fill(localPassword);
      await button(w.create).click();

      await expect.element(heading()).toHaveTextContent(w.checkEmail);
      await expect
        .element(page.getByRole("progressbar"))
        .toHaveAttribute("aria-valuetext", w.confirmPosition);
      expect((await client.session())?.account).toMatchObject({
        email: "ana@example.com",
        emailVerified: false,
      });
      expect(routerNavigations()).toEqual([]);
      expect(await onboarding.saved()).toMatchObject({ step: "confirm_email", method: "email" });
      await button(w.confirmed).click();
      await expect.element(page.getByText(w.notYet)).toBeVisible();

      await client.openLink(client.lastEmail("ana@example.com", "verify_email")!.link);
      await button(w.confirmed).click();
      const yearly = button(localPaywallLabels(locale).yearly);
      await expect.element(yearly).toBeVisible();
      await expect
        .element(page.getByRole("progressbar"))
        .toHaveAttribute("aria-valuetext", w.plansPosition);
      expect(routerNavigations()).toEqual([]);
      expect(analytics.read().map((entry) => entry.event)).not.toContain("onboarding_completed");
      expect(await onboarding.saved()).toMatchObject({ step: "paywall" });
      await yearly.click();
      await expect.poll(() => onboarding.saved()).toBeNull();
      expect((await client.subscription()).active).toBe(true);
      expect(purchases.read().map((purchase) => purchase.period)).toEqual(["yearly"]);
      expect(routerNavigations()).toEqual([]);
      const funnel = analytics.read();
      const order = funnel.map((entry) => entry.event);
      expect(order.indexOf("purchase_completed")).toBeLessThan(
        order.indexOf("onboarding_completed"),
      );
      expect(funnel.filter((entry) => entry.event.startsWith("onboarding_"))).toEqual([
        { event: "onboarding_started", properties: { flow, step_count: 11 } },
        viewed("promise", "promise", 1),
        viewed("lists_most", "question", 2),
        answered("lists_most"),
        viewed("demo", "demo", 3),
        viewed("shares_with", "question", 4),
        viewed("demo", "demo", 3),
        viewed("lists_most", "question", 2),
        answered("lists_most"),
        viewed("demo", "demo", 3),
        viewed("shares_with", "question", 4),
        answered("shares_with"),
        viewed("gets_in_way", "question", 5),
        answered("gets_in_way"),
        viewed("found_us", "question", 6),
        answered("found_us", "friend_or_family"),
        viewed("setting_up", "progress", 7),
        viewed("starter_list", "reveal", 8),
        viewed("save_list", "account", 9),
        {
          event: "onboarding_account_completed",
          properties: { flow, step: "save_list", method: "email" },
        },
        viewed("confirm_email", "confirm", 10),
        viewed("paywall", "paywall", 11),
        { event: "onboarding_completed", properties: { flow } },
      ]);
      const sent = JSON.stringify(funnel);
      expect(answers.filter((answer) => sent.includes(answer))).toEqual([]);
      expect(funnel.filter((entry) => "answer" in entry.properties)).toEqual([
        answered("found_us", "friend_or_family"),
      ]);
      expect(sent).not.toContain("ana@example.com");
      expect(sent).not.toContain(w.typed);
      expect(JSON.stringify(errors.read())).not.toContain(w.typed);
    },
  );

  test("the welcome's Sign in link leaves the first run without a question", async () => {
    const { onboarding } = await show(<OnboardingScreen />, { signedOut: true });
    await page.getByRole("button", { name: "I already have an account" }).click();
    expect(routerNavigations()).toEqual(["/sign-in"]);
    expect(await onboarding.saved()).toBeNull();
  });

  test("trying one list doesn't count for the list picked after going back", async () => {
    await show(<OnboardingScreen />, { subscribed: false, signedOut: true });
    await button("Get started").click();
    await button("Counts and habits").click();
    await button("Continue").click();
    await page.getByRole("checkbox", { name: "Glasses of water", exact: true }).click();
    await button("Back").click();
    await button("Home projects").click();
    await button("Continue").click();
    await expect.element(heading()).toHaveTextContent("Try your Home projects list");
    await button("Continue").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Try it once to continue.");
    await button("Fix the shelf: Doing. Move to Done").click();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    await button("Continue").click();
    await expect.element(heading()).toHaveTextContent("Who else will use it?");
  });

  test("a device that quit at the account step reopens there, and the funnel counts one start", async () => {
    const { analytics } = await show(<OnboardingScreen />, {
      signedOut: true,
      subscribed: false,
      onboardingLeftAt: {
        step: "save_list",
        answers: {
          lists_most: ["packing"],
          shares_with: ["just_me"],
          gets_in_way: [],
          found_us: ["google"],
        },
      },
    });
    await expect.element(heading()).toHaveTextContent("Save your list");
    await expect.element(button("Continue with Apple")).toBeVisible();
    await expect.poll(() => analytics.read()).toEqual([viewed("save_list", "account", 9)]);
  });

  test("Já tenho conta turns the account step's heading into signing in", async () => {
    await show(<OnboardingScreen />, {
      signedOut: true,
      subscribed: false,
      locale: "pt-BR",
      onboardingLeftAt: {
        step: "save_list",
        answers: {
          lists_most: ["packing"],
          shares_with: ["just_me"],
          gets_in_way: [],
          found_us: ["google"],
        },
      },
    });
    await expect.element(heading()).toHaveTextContent("Salve sua lista");
    await button("Já tenho conta").click();
    await expect.element(heading()).toHaveTextContent("Entre para ver suas listas");
    await expect.element(page.getByText("Elas ficam no iPhone, iPad, Mac e na web.")).toBeVisible();
    expect(page.getByText(/crie sua conta/i).elements()).toEqual([]);
  });

  test("a device that reached the paywall, signed out, reopens on the account step, never the paywall", async () => {
    const { purchases } = await show(<OnboardingScreen />, {
      signedOut: true,
      subscribed: false,
      onboardingLeftAt: {
        step: "paywall",
        answers: {
          lists_most: ["packing"],
          shares_with: ["just_me"],
          gets_in_way: [],
          found_us: ["google"],
        },
      },
    });
    await expect.element(heading()).toHaveTextContent("Save your list");
    expect(routerNavigations()).toEqual([]);
    expect(purchases.read()).toEqual([]);
  });

  test.each(["save_list", "confirm_email"])(
    "signed up but not confirmed yet, a device left at %s reopens on Check your email as one of the first run's steps, with no header or Settings over it",
    async (step) => {
      await show(<OnboardingScreen />, {
        subscribed: false,
        before: (client) =>
          client
            .signUp({ email: "ana@example.com", password: localPassword })
            .then(() => undefined),
        onboardingLeftAt: {
          step,
          answers: {
            lists_most: ["packing"],
            shares_with: ["just_me"],
            gets_in_way: [],
            found_us: ["google"],
          },
        },
      });
      await expect.element(heading()).toHaveTextContent("Check your email");
      await expect
        .element(page.getByRole("progressbar"))
        .toHaveAttribute("aria-valuetext", "Step 10 of 11");
      for (const name of ["Settings", "Account"]) expect(button(name).elements()).toEqual([]);
    },
  );

  test("a signed-in device that reached the paywall reopens on it, with Settings in the corner and read first", async () => {
    await show(<OnboardingScreen />, {
      subscribed: false,
      onboardingLeftAt: {
        step: "paywall",
        answers: {
          lists_most: ["packing"],
          shares_with: ["just_me"],
          gets_in_way: [],
          found_us: ["google"],
        },
      },
    });
    await expect.element(button("$14.99 a year, first week free")).toBeVisible();
    const settings = button("Settings").element();
    const plan = button("$14.99 a year, first week free").element();
    expect(
      settings.compareDocumentPosition(plan) & Node.DOCUMENT_POSITION_FOLLOWING,
      "screen readers reach Settings before the plans",
    ).toBeTruthy();
    await button("Settings").click();
    expect(routerNavigations()).toEqual(["/account"]);
  });

  test("signing in with Apple at the account step reports it as Apple and goes on to the paywall", async () => {
    const { analytics } = await show(<OnboardingScreen />, {
      signedOut: true,
      subscribed: false,
      onboardingLeftAt: {
        step: "save_list",
        answers: {
          lists_most: ["packing"],
          shares_with: ["just_me"],
          gets_in_way: [],
          found_us: ["google"],
        },
      },
    });
    await button("Continue with Apple").click();
    await expect.element(button("$14.99 a year, first week free")).toBeVisible();
    expect(routerNavigations()).toEqual([]);
    expect(analytics.read()).toContainEqual({
      event: "onboarding_account_completed",
      properties: { flow, step: "save_list", method: "apple" },
    });
  });

  test("signing out forgets this device's answers and edited list, so the next person starts fresh", async () => {
    const { client, onboarding, starterList } = await show(<SignOutWatch />, {
      starterListLeft: {
        id: "00000000-0000-4000-8000-0000000000d1",
        name: "Trip",
        kind: "simple",
        icon: "luggage",
        color: "sky",
        items: [{ name: "Passport" }],
      },
      onboardingLeftAt: {
        step: "paywall",
        answers: {
          lists_most: ["packing"],
          shares_with: ["just_me"],
          gets_in_way: [],
          found_us: ["google"],
        },
      },
    });
    await expect.element(page.getByText("Saved: paywall")).toBeVisible();
    await button("Sign out").click();
    await expect.element(page.getByText("Saved: nothing")).toBeVisible();
    expect(await client.session()).toBeNull();
    expect(await onboarding.saved()).toBeNull();
    expect(await starterList.saved()).toBeNull();
  });

  test("#400: a subscribed account signing in at the account step opens its lists, and the first run never completes", async () => {
    const { analytics } = await show(<WelcomeOrElsewhere />, {
      signedOut: true,
      onboardingLeftAt: {
        step: "save_list",
        answers: {
          lists_most: ["packing"],
          shares_with: ["just_me"],
          gets_in_way: [],
          found_us: ["google"],
        },
      },
    });
    await expect.element(heading()).toHaveTextContent("Save your list");
    await button("Sign in as you").click();
    await expect.element(page.getByText("Opened /")).toBeVisible();
    const events = analytics.read().map((entry) => entry.event);
    expect(events).not.toContain("onboarding_account_completed");
    expect(events).not.toContain("onboarding_completed");
    expect(routerNavigations()).toEqual([]);
  });

  test("#400: an account with nothing yet, signing in at the account step, waits for the check, then completes the account step once and shows the paywall", async () => {
    const { analytics } = await show(<WelcomeOrElsewhere />, {
      signedOut: true,
      subscribed: false,
      onboardingLeftAt: {
        step: "save_list",
        answers: {
          lists_most: ["packing"],
          shares_with: ["just_me"],
          gets_in_way: [],
          found_us: ["google"],
        },
      },
    });
    await expect.element(heading()).toHaveTextContent("Save your list");
    await button("Sign in as you").click();
    await expect.element(button("$14.99 a year, first week free")).toBeVisible();
    expect(routerNavigations()).toEqual([]);
    const events = analytics.read().map((entry) => entry.event);
    expect(events.filter((event) => event === "onboarding_account_completed")).toHaveLength(1);
    expect(events).not.toContain("onboarding_started");
    expect(events).not.toContain("onboarding_completed");
    expect(page.getByText("Opened /").query()).toBeNull();
  });

  const atPaywall = {
    step: "paywall",
    answers: {
      lists_most: ["packing"],
      shares_with: ["just_me"],
      gets_in_way: [],
      found_us: ["google"],
    },
  } satisfies SavedJourney;

  test.each([
    {
      way: "buying a plan",
      before: "purchase_completed" as const,
      subscribe: async () => {
        await button("$14.99 a year, first week free").click();
      },
    },
    {
      way: "restoring a purchase the store holds",
      before: "purchases_restored" as const,
      subscribe: async (screen: Shown) => {
        screen.purchases.storeHoldsPurchase();
        await button("Restore purchases").click();
      },
    },
    {
      way: "checking again after subscribing elsewhere, while the lists reload",
      before: "subscription_checked" as const,
      subscribe: async (screen: Shown) => {
        screen.client.subscribe();
        const release = screen.client.holdNext("listLists");
        await page.getByRole("button", { name: "I already subscribed" }).click();
        await expect.element(page.getByText("Opened /")).toBeVisible();
        release();
      },
    },
  ])(
    "on the first run's paywall, $way completes the first run once, forgets it and opens the lists, never the paywall screen",
    async ({ before, subscribe }) => {
      const screen = await show(<WelcomeOrElsewhere />, {
        subscribed: false,
        onboardingLeftAt: atPaywall,
      });
      await expect.element(button("Restore purchases")).toBeVisible();
      expect(page.getByText("Opened /subscribe").query()).toBeNull();
      await subscribe(screen);
      await expect.element(page.getByText("Opened /")).toBeVisible();
      await expect.poll(() => screen.onboarding.saved()).toBeNull();
      const events = screen.analytics.read().map((entry) => entry.event);
      expect(events.filter((event) => event === "onboarding_completed")).toHaveLength(1);
      expect(events.indexOf(before)).toBeLessThan(events.indexOf("onboarding_completed"));
      expect(routerNavigations()).toEqual([]);
    },
  );

  test.each([
    {
      answer: "has no subscription yet",
      words:
        "Tastik doesn't see a subscription on this account yet. If you just subscribed, check again in a moment.",
    },
    {
      answer: "doesn't answer",
      words: "Tastik couldn't check your subscription just now. Try again.",
    },
  ])(
    "after buying, when the server $answer, the plans stay and say so, and checking again opens the lists",
    async ({ answer, words }) => {
      const { client } = await show(<WelcomeOrElsewhere />, {
        subscribed: false,
        onboardingLeftAt: atPaywall,
      });
      await expect.element(button("Restore purchases")).toBeVisible();
      const check = vi.spyOn(client, "subscription");
      if (answer === "doesn't answer") {
        check.mockRejectedValue(new TastikApiError(503, { error: "subscription_check_failed" }));
      } else {
        check.mockResolvedValue({ active: false, expiresAt: null });
      }
      await button("$14.99 a year, first week free").click();
      await expect.element(page.getByRole("alert")).toHaveTextContent(words);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      await expect.element(page.getByRole("alert")).toHaveTextContent(words);
      expect(page.getByText("Opened /subscribe").query()).toBeNull();
      check.mockRestore();
      await button("I already subscribed").click();
      await expect.element(page.getByText("Opened /")).toBeVisible();
    },
  );
});
