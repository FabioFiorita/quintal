import { useSession, useSignIn, useSignOut } from "@capshug/client";
import { localPassword } from "@quintal/auth/client/local";
import { Pressable, Text } from "react-native";
import { setUses24hourClock } from "@quintal/mobile-testing/expo-localization";
import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import OnboardingRoute from "../../app/onboarding.tsx";
import { EntryGate } from "../paywall/entry-gate.tsx";
import { onboardingRoute } from "./route.ts";
import { useTestScreen } from "../../testing/screen.tsx";

const flow = "capshug_first_run";
const button = (name: string) => page.getByRole("button", { name, exact: true });
const heading = () => page.getByRole("heading").first();

function viewed(step: string, kind: string, position: number) {
  return {
    event: "onboarding_step_viewed",
    properties: { flow, step, kind, position, step_count: 9 },
  };
}

function answered(step: string, answer?: string) {
  return {
    event: "onboarding_question_answered",
    properties: { flow, step, ...(answer ? { answer } : {}) },
  };
}

function CheckSession() {
  const session = useSession();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Check the session"
      onPress={() => void session.refetch()}
    />
  );
}

function OnboardingOrElsewhere() {
  const session = useSession();
  const signIn = useSignIn();
  return (
    <EntryGate
      account={session.data?.account.id}
      verified={session.data?.account.emailVerified === true}
    >
      {({ welcomes, firstScreen }) =>
        welcomes ? (
          <>
            <OnboardingRoute />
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

function OnboardingWithSignOut() {
  const signOut = useSignOut();
  return (
    <>
      <OnboardingRoute />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign out from Account"
        onPress={() => signOut.mutate()}
      />
    </>
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Capshug's onboarding on the phone", () => {
  const { show } = useTestScreen();
  beforeEach(() => setRouterHistory({ routeHeaderShown: onboardingRoute.headerShown }));
  const signedOut = {
    subscribed: false,
    before: (client: { signOut(): Promise<unknown> }) => client.signOut(),
  };
  const atAccount = {
    step: "save_plan",
    answers: { medicines: ["one_or_two"], trouble: ["forgetting"], found_us: ["google"] },
  };

  test("ONB-1: walks someone new from the welcome through the account to the paywall, buying signed in and reporting each step with how they found Capshug and no other answer or the email", async () => {
    const { client, analytics, onboarding, purchases } = await show(
      <>
        <OnboardingRoute />
        <CheckSession />
      </>,
      signedOut,
    );

    await expect
      .element(heading())
      .toHaveTextContent("Never wonder if you already took your medicine");
    expect(document.querySelectorAll("svg g")).toHaveLength(2);
    await expect.element(page.getByRole("progressbar")).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Account" })).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("link", { name: "Already have an account? Sign in" }))
      .toBeVisible();
    await button("Get started").click();

    await expect.element(heading()).toHaveTextContent("Tap Take and watch the pack empty");
    await expect.element(page.getByText("Time to take Losartana")).toBeVisible();
    await button("Take").click();
    await expect.element(page.getByText(/^Taken at 8:00\sAM$/)).toBeVisible();
    await expect.element(page.getByLabelText("Blister pack with 9 of 10 left")).toBeInTheDocument();
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("How many daily medicines do you track?");
    await button("Continue").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Pick one to go on.");
    await button("For someone I care for").click();
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("What trips you up most?");
    await button("Running out of stock").click();
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("How did you find Capshug?");
    await expect
      .element(page.getByText("Capshug is made by one person, so this really helps."))
      .toBeVisible();
    await button("YouTube").click();
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("Preparing your routine");
    await expect.element(button("Continue")).not.toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(2400);
    await expect.element(page.getByText("Making room for your blister packs")).toBeVisible();
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("Your routine is ready");
    await expect
      .element(
        page.getByText(
          "Add their medicines to your account and keep track of every dose for them.",
        ),
      )
      .toBeVisible();
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("Create your account to save your plan");
    await expect
      .element(page.getByText("Your medicines stay safe and show up on all your devices."))
      .toBeVisible();
    expect(await onboarding.saved()).toEqual({
      step: "save_plan",
      answers: { medicines: ["caregiver"], trouble: ["stock"], found_us: ["youtube"] },
    });
    expect(purchases.read()).toEqual([]);
    await page.getByRole("textbox", { name: "Email" }).fill("ana@example.com");
    await page.getByLabelText("Password").fill(localPassword);
    await button("Create account").click();
    await expect.poll(async () => (await client.session())?.account.emailVerified).toBe(false);
    await expect.element(heading()).toHaveTextContent("Create your account to save your plan");
    expect(analytics.read().map((entry) => entry.event)).not.toContain(
      "onboarding_account_completed",
    );
    await client.openLink(client.lastEmail("ana@example.com", "verify_email")!.link);
    await button("Check the session").click();

    await page.getByRole("button", { name: "$19.99 a year, first week free" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    const account = await client.session();
    expect(account?.account.email).toBe("ana@example.com");
    expect(purchases.read()).toEqual([
      expect.objectContaining({ user: expect.stringContaining(account!.account.id) }),
    ]);
    expect(await onboarding.saved()).toBeNull();

    await expect
      .poll(() => analytics.read().filter((entry) => entry.event !== "signed_in"))
      .toEqual([
        { event: "onboarding_started", properties: { flow, step_count: 9 } },
        viewed("promise", "promise", 1),
        viewed("demo", "demo", 2),
        viewed("medicines", "question", 3),
        answered("medicines"),
        viewed("trouble", "question", 4),
        answered("trouble"),
        viewed("found_us", "question", 5),
        answered("found_us", "youtube"),
        viewed("preparing", "progress", 6),
        viewed("reveal", "reveal", 7),
        viewed("save_plan", "account", 8),
        {
          event: "onboarding_account_completed",
          properties: { flow, step: "save_plan", method: "email" },
        },
        viewed("paywall", "paywall", 9),
        { event: "purchase_started", properties: { period: "yearly" } },
        { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
        { event: "onboarding_completed", properties: { flow } },
      ]);
    const sent = JSON.stringify(analytics.read());
    expect(sent).not.toMatch(/caregiver|stock|forgetting|times/);
    expect(analytics.read().filter((entry) => "answer" in entry.properties)).toEqual([
      answered("found_us", "youtube"),
    ]);
    expect(sent).not.toContain("ana@example.com");
  });

  test.each([
    [
      "en",
      "How did you find Capshug?",
      "Capshug is made by one person, so this really helps.",
      "A friend or family member",
      "Continue",
      "Preparing your routine",
    ],
    [
      "pt-BR",
      "Como você conheceu o Capshug?",
      "O Capshug é feito por uma pessoa só, então isso ajuda muito.",
      "Amigo ou família",
      "Continuar",
      "Preparando sua rotina",
    ],
  ] as const)(
    "in %s, asks how people found Capshug and reports only that answer, as its code",
    async (locale, title, lead, friend, next, preparing) => {
      const { analytics } = await show(<OnboardingRoute />, {
        ...signedOut,
        locale,
        onboardingLeftAt: {
          step: "found_us",
          answers: { medicines: ["one_or_two"], trouble: ["forgetting"] },
        },
      });
      await expect.element(heading()).toHaveTextContent(title);
      await expect.element(page.getByText(lead)).toBeVisible();
      await button(friend).click();
      await button(next).click();
      await expect.element(heading()).toHaveTextContent(preparing);
      expect(analytics.read()).toEqual([
        viewed("found_us", "question", 5),
        answered("found_us", "friend_or_family"),
        viewed("preparing", "progress", 6),
      ]);
    },
  );

  test("the welcome's Sign in link leaves the first run without a question", async () => {
    const { onboarding } = await show(<OnboardingRoute />, signedOut);
    await page.getByRole("link", { name: "Already have an account? Sign in" }).click();
    expect(routerNavigations()).toEqual(["/sign-in"]);
    expect(await onboarding.saved()).toBeNull();
  });

  test("a device that quit at the account step reopens there, signed out never on the paywall", async () => {
    const { analytics, purchases } = await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: { ...atAccount, step: "paywall" },
    });
    await expect.element(heading()).toHaveTextContent("Create your account to save your plan");
    await expect.element(button("Continue with Apple")).toBeVisible();
    await expect.poll(() => analytics.read()).toEqual([viewed("save_plan", "account", 8)]);
    expect(purchases.read()).toEqual([]);
  });

  test("a signed-in device that reached the paywall reopens on it, with Account to sign out", async () => {
    await show(<OnboardingRoute />, {
      subscribed: false,
      onboardingLeftAt: { ...atAccount, step: "paywall" },
    });
    await expect.element(page.getByRole("button", { name: "$3.99 a month" })).toBeVisible();
    await page.getByRole("button", { name: "Account" }).click();
    expect(routerNavigations()).toEqual(["/account"]);
  });

  test("signing in with Apple at the account step reports it as Apple and opens the paywall, with no email to confirm", async () => {
    const { analytics, purchases } = await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: atAccount,
    });
    await button("Continue with Apple").click();
    await expect.element(page.getByRole("button", { name: "$3.99 a month" })).toBeVisible();
    expect(analytics.read()).toContainEqual({
      event: "onboarding_account_completed",
      properties: { flow, step: "save_plan", method: "apple" },
    });
    expect(analytics.read()).toContainEqual(viewed("paywall", "paywall", 9));
    expect(purchases.read()).toEqual([]);
  });

  test("ACC-5: signing out forgets this device's answers, so the next person starts on the welcome", async () => {
    const { client, onboarding } = await show(<AccountRoute />, {
      subscribed: false,
      onboardingLeftAt: { ...atAccount, step: "paywall" },
    });
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Sign out", exact: true })
      .click();
    await expect.poll(() => client.session()).toBeNull();
    expect(await onboarding.saved()).toBeNull();
  });

  test("ACC-5: signing out over the first run's paywall opens the welcome for the next person", async () => {
    await show(<OnboardingWithSignOut />, {
      subscribed: false,
      onboardingLeftAt: { ...atAccount, step: "paywall" },
    });
    await expect.element(button("$3.99 a month")).toBeVisible();
    await button("Sign out from Account").click();
    await expect
      .element(heading())
      .toHaveTextContent("Never wonder if you already took your medicine");
    await expect.element(button("Get started")).toBeVisible();
    await expect.element(button("Account")).not.toBeInTheDocument();
  });

  test("speaks Portuguese, on a 24-hour phone", async () => {
    setUses24hourClock(true);
    await show(<OnboardingRoute />, { ...signedOut, locale: "pt-BR" });
    await expect
      .element(heading())
      .toHaveTextContent("Nunca mais fique na dúvida se já tomou seu remédio");
    await expect.element(page.getByRole("link", { name: "Já tem conta? Entrar" })).toBeVisible();
    await button("Começar").click();
    await button("Tomar").click();
    await expect.element(page.getByText("Tomado às 08:00")).toBeVisible();
    await button("Continuar").click();
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Etapa 3 de 8");
    await expect.element(button("Para alguém de quem eu cuido")).toBeVisible();
  });

  test("#400: a subscribed account signing in at the account step opens Today, and the first run never completes", async () => {
    const { analytics } = await show(<OnboardingOrElsewhere />, {
      before: (client) => client.signOut(),
      onboardingLeftAt: atAccount,
    });
    await expect.element(heading()).toHaveTextContent("Create your account to save your plan");
    await button("Sign in as you").click();
    await expect.element(page.getByText("Opened /")).toBeVisible();
    const events = analytics.read().map((entry) => entry.event);
    expect(events).not.toContain("onboarding_account_completed");
    expect(events).not.toContain("onboarding_completed");
    expect(routerNavigations()).toEqual([]);
  });
});
