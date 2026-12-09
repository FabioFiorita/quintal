import { useSession, useSignIn, useSignOut } from "@capshug/client";
import type { CreateMedicine } from "@capshug/contracts";
import { localPassword } from "@quintal/auth/client/local";
import { Pressable, Text } from "react-native";
import { setUses24hourClock } from "@quintal/mobile-testing/expo-localization";
import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import OnboardingRoute from "../../app/onboarding.tsx";
import VerifyEmailRoute from "../../app/verify-email.tsx";
import { EntryGate } from "../paywall/entry-gate.tsx";
import { onboardingRoute } from "./route.ts";
import { useTestScreen } from "../../testing/screen.tsx";

const flow = "capshug_first_run";
const steps = 13;
const button = (name: string) => page.getByRole("button", { name, exact: true });
const checkbox = (name: string) => page.getByRole("checkbox", { name, exact: true });
const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });
const title = (name: string) => page.getByRole("heading", { name, exact: true });

function viewed(step: string, kind: string, position: number) {
  return {
    event: "onboarding_step_viewed",
    properties: { flow, step, kind, position, step_count: steps },
  };
}

function answered(step: string, answer?: string) {
  return {
    event: "onboarding_question_answered",
    properties: { flow, step, ...(answer ? { answer } : {}) },
  };
}

const keptOmeprazol: CreateMedicine = {
  id: "00000000-0000-4000-8000-0000000000c1",
  name: "Omeprazol",
  form: "pill",
  stock: null,
  schedules: [
    {
      id: "00000000-0000-4000-8000-0000000000c2",
      kind: "times",
      startsOn: "2026-12-09",
      times: [{ time: "08:00", amount: 1 }],
      every: 1,
      unit: "day",
    },
  ],
};

const keptWhenNeeded: CreateMedicine = {
  ...keptOmeprazol,
  schedules: [
    { id: "00000000-0000-4000-8000-0000000000c2", kind: "as_needed", startsOn: "2026-12-09" },
  ],
};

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

function OnboardingOrCheckEmail() {
  const session = useSession();
  return (
    <EntryGate
      account={session.data?.account.id}
      verified={session.data?.account.emailVerified === true}
    >
      {({ welcomes, firstScreen }) =>
        welcomes ? (
          <OnboardingRoute />
        ) : firstScreen === "/verify-email" ? (
          <VerifyEmailRoute />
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
  vi.setSystemTime(new Date("2026-12-09T15:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Capshug's first run on the phone", () => {
  const { show } = useTestScreen();
  beforeEach(() => setRouterHistory({ routeHeaderShown: onboardingRoute.headerShown }));
  const signedOut = {
    subscribed: false,
    before: (client: { signOut(): Promise<unknown> }) => client.signOut(),
  };
  const answers = { for_whom: ["me"], trouble: ["forgetting"], found_us: ["google"] };
  const atAccount = { step: "save_plan", answers };

  test("ONB-1: sets up someone's own medicine, lets them take it once, shows it back and reaches the paywall, reporting each step with how they found Capshug and nothing about the medicine", async () => {
    const { client, analytics, onboarding, firstMedicine, purchases } = await show(
      <>
        <OnboardingRoute />
        <CheckSession />
      </>,
      signedOut,
    );

    await expect.element(title("Your medicines on time, without a doubt.")).toBeVisible();
    await expect.element(title("0 of 3 taken")).toBeVisible();
    await expect.element(page.getByRole("progressbar")).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Settings" })).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("link", { name: "Already have an account? Sign in" }))
      .toBeVisible();
    await button("Get started").click();

    await expect.element(title("Who are the medicines for?")).toBeVisible();
    await button("Continue").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Pick one to go on.");
    await button("For me").click();
    await button("Continue").click();

    await expect.element(title("Which medicine do you take?")).toBeVisible();
    await button("Continue").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Enter the medicine's name.");
    await textbox("Medicine name").fill("Omeprazol");
    await button("Continue").click();

    await expect.element(title("How often do you take it?")).toBeVisible();
    await expect.element(button("Every day")).toHaveAttribute("aria-selected", "true");
    await button("Continue").click();

    await expect.element(title("What time do you take it?")).toBeVisible();
    await expect.element(page.getByText("It's time to take Omeprazol")).toBeVisible();
    await button("Continue").click();

    await expect.element(title("How many are left?")).toBeVisible();
    await page.getByRole("textbox", { name: "How many do you have? (optional)" }).fill("30");
    await expect.element(page.getByText("30 left").first()).toBeVisible();
    await button("Continue").click();

    await expect.element(title("Tap Take")).toBeVisible();
    await button("Continue").click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Tap Take to see how it works.");
    await button("Take Omeprazol").click();
    await expect.element(title("That's it, every day.")).toBeVisible();
    await expect.element(page.getByText(/^Taken at 8:00\sAM$/)).toBeVisible();
    await expect.element(page.getByLabelText("29 left")).toBeInTheDocument();
    await button("Continue").click();

    await expect.element(title("What gets in the way most?")).toBeVisible();
    await checkbox("Running out").click();
    await expect.element(page.getByText("A heads-up before it runs out")).toBeVisible();
    await button("Continue").click();

    await expect.element(title("How did you find Capshug?")).toBeVisible();
    await expect
      .element(page.getByText("Capshug is made by one person, so this really helps."))
      .toBeVisible();
    await button("YouTube").click();
    await button("Continue").click();

    await expect.element(title("Preparing your routine")).toBeVisible();
    await expect.element(button("Continue")).not.toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(2400);
    await expect.element(page.getByText("Making room for your blister pack")).toBeVisible();
    await button("Continue").click();

    await expect
      .element(page.getByRole("heading", { name: /^Your 8:00\sAM reminder is ready$/u }))
      .toBeVisible();
    await expect.element(page.getByText(/^Every day at 8:00\sAM/)).toBeVisible();
    await expect
      .element(page.getByText("30 left, with a heads-up before it runs out"))
      .toBeVisible();
    await expect.element(page.getByText("A heads-up before it runs out")).not.toBeInTheDocument();
    await button("Continue").click();

    await expect.element(title("Create your account to save your plan")).toBeVisible();
    expect(await onboarding.saved()).toEqual({
      step: "save_plan",
      answers: { for_whom: ["me"], trouble: ["stock"], found_us: ["youtube"] },
    });
    expect(await firstMedicine.saved()).toMatchObject({
      name: "Omeprazol",
      form: "pill",
      stock: 30,
      schedules: [{ kind: "times", every: 1, unit: "day", times: [{ time: "08:00", amount: 1 }] }],
    });
    expect(purchases.read()).toEqual([]);
    await page.getByRole("textbox", { name: "Email" }).fill("ana@example.com");
    await page.getByLabelText("Password").fill(localPassword);
    await button("Create account").click();
    await expect.poll(async () => (await client.session())?.account.emailVerified).toBe(false);
    await client.openLink(client.lastEmail("ana@example.com", "verify_email")!.link);
    await button("Check the session").click();

    await page.getByRole("button", { name: "$19.99 a year, first week free" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    expect(await onboarding.saved()).toBeNull();

    await expect
      .poll(() => analytics.read().filter((entry) => entry.event !== "signed_in"))
      .toEqual([
        { event: "onboarding_started", properties: { flow, step_count: steps } },
        viewed("promise", "promise", 1),
        viewed("for_whom", "question", 2),
        answered("for_whom"),
        viewed("medicine", "form", 3),
        viewed("how_often", "form", 4),
        viewed("times", "form", 5),
        viewed("stock", "form", 6),
        viewed("take", "demo", 7),
        viewed("trouble", "question", 8),
        answered("trouble"),
        viewed("found_us", "question", 9),
        answered("found_us", "youtube"),
        viewed("preparing", "progress", 10),
        viewed("reveal", "reveal", 11),
        viewed("save_plan", "account", 12),
        {
          event: "onboarding_account_completed",
          properties: { flow, step: "save_plan", method: "email" },
        },
        viewed("paywall", "paywall", 13),
        { event: "purchase_started", properties: { period: "yearly" } },
        { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
        { event: "onboarding_completed", properties: { flow } },
        { event: "medicine_added", properties: { created_via: "manual" } },
      ]);
    const sent = JSON.stringify(analytics.readAll());
    expect(sent).not.toMatch(/Omeprazol|08:00|ana@example\.com/);
    expect(analytics.read().filter((entry) => "answer" in entry.properties)).toEqual([
      answered("found_us", "youtube"),
    ]);
  });

  test("ONB-1: signed in, Anvisa names show under the name, and one tap links its ingredient", async () => {
    const { client, firstMedicine } = await show(<OnboardingRoute />, {
      subscribed: false,
      onboardingLeftAt: { step: "medicine", answers: { for_whom: ["me"] } },
    });
    const asked = vi.spyOn(client, "catalogMedicines");
    await textbox("Medicine name").fill("Omep");
    await vi.advanceTimersByTimeAsync(100);
    await button("Omeprazol").click();
    await expect.element(textbox("Medicine name")).toHaveValue("Omeprazol");
    await expect
      .element(page.getByText("Active ingredient: omeprazol", { exact: true }))
      .toBeVisible();
    expect(asked).toHaveBeenCalled();
    await expect
      .poll(() => firstMedicine.saved())
      .toMatchObject({
        name: "Omeprazol",
        activeIngredient: "omeprazol",
        catalogCode: "105730284",
      });
  });

  test("ONB-1: signed out, Anvisa names show under the name too, and a name not picked is kept as typed", async () => {
    const { client, firstMedicine } = await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: { step: "medicine", answers: { for_whom: ["someone"] } },
    });
    const asked = vi.spyOn(client, "catalogMedicines");
    await expect.element(title("Which medicine do they take?")).toBeVisible();
    await expect.element(title("Their medicine")).toBeVisible();
    await textbox("Medicine name").fill("Omep");
    await vi.advanceTimersByTimeAsync(100);
    await expect.element(button("Omeprazol")).toBeVisible();
    expect(asked).toHaveBeenCalled();
    await expect.poll(() => firstMedicine.saved()).toMatchObject({ name: "Omep" });
  });

  test("ONB-1: the form picked under the name sets the dose unit, the count and the pack on the later steps", async () => {
    const { firstMedicine } = await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: { step: "medicine", answers: { for_whom: ["me"] } },
    });
    await textbox("Medicine name").fill("Lacrifilm");
    await expect.element(button("Pill")).toHaveAttribute("aria-selected", "true");
    await button("Drops").click();
    await expect.element(button("Drops")).toHaveAttribute("aria-selected", "true");
    await button("Continue").click();

    await expect.element(title("How often do you use it?")).toBeVisible();
    await button("Continue").click();

    await expect.element(title("What time do you use it?")).toBeVisible();
    await expect.element(page.getByText("It's time to use Lacrifilm")).toBeVisible();
    await expect.element(page.getByText("Dose in drops", { exact: true })).toBeVisible();
    await expect.element(textbox("Dose at time 1")).toHaveValue("1");
    await button("Continue").click();

    await expect.element(title("How much is left?")).toBeVisible();
    await expect.element(page.getByText("Capshug tells you before it runs out.")).toBeVisible();
    await page
      .getByRole("textbox", { name: "How much do you have, in drops? (optional)" })
      .fill("200");
    await expect.element(page.getByText("200 drops left").first()).toBeVisible();
    await button("Continue").click();

    await expect.element(title("Tap Use")).toBeVisible();
    await expect.element(page.getByText("Use", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Take", { exact: true })).not.toBeInTheDocument();
    await button("Continue").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Tap Use to see how it works.");
    await button("Use Lacrifilm").click();
    await expect.element(page.getByText(/^Used at 8:00\sAM$/)).toBeVisible();
    await expect.element(page.getByText("Used", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Taken", { exact: true })).not.toBeInTheDocument();
    await expect.element(page.getByLabelText("199 drops left")).toBeInTheDocument();
    await expect.element(page.getByText(/pill/i)).not.toBeInTheDocument();

    await expect
      .poll(() => firstMedicine.saved())
      .toMatchObject({
        name: "Lacrifilm",
        form: "drops",
        unit: "drop",
        stock: 200,
        schedules: [{ kind: "times", times: [{ time: "08:00", amount: 1 }] }],
      });
  });

  test("ONB-1: taking the first dose from an empty pack leaves 0, never a negative count", async () => {
    await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: { step: "take", answers },
      firstMedicineKept: { ...keptOmeprazol, stock: 0 },
    });
    await button("Take Omeprazol").click();
    await expect.element(page.getByText(/^Taken at 8:00\sAM$/)).toBeVisible();
    await expect.element(page.getByLabelText("0 left", { exact: true })).toBeInTheDocument();
    await expect.element(page.getByText(/-\d/)).not.toBeInTheDocument();
  });

  test("ONB-1: preparing a counted liquid talks about what's left, not a blister pack", async () => {
    await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: { step: "preparing", answers },
      firstMedicineKept: {
        ...keptOmeprazol,
        name: "Xarope",
        form: "liquid",
        unit: "ml",
        stock: 120,
      },
    });
    await expect.element(title("Preparing your routine")).toBeVisible();
    await vi.advanceTimersByTimeAsync(2400);
    await expect.element(page.getByText("Keeping count of what's left")).toBeVisible();
    await expect
      .element(page.getByText("Making room for your blister pack"))
      .not.toBeInTheDocument();
  });

  test("ONB-1: on some weekdays, the days open right under that choice, and the days picked are kept, starting with today", async () => {
    const { firstMedicine } = await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: { step: "how_often", answers: { for_whom: ["someone"] } },
      firstMedicineKept: keptOmeprazol,
    });
    await expect.element(title("How often do they take it?")).toBeVisible();
    await button("On some days of the week").click();
    await expect.element(checkbox("Wed")).toBeChecked();
    expect(
      checkbox("Sun").element().compareDocumentPosition(button("Every few hours").element()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await checkbox("Mon").click();
    await button("Continue").click();
    await expect.element(title("What time do they take it?")).toBeVisible();
    await expect
      .poll(async () => (await firstMedicine.saved())?.schedules)
      .toMatchObject([{ kind: "times", every: 1, unit: "week", weekdays: [1, 3] }]);
  });

  test("ONB-1: every few hours asks for the first dose and the hours between doses", async () => {
    const { firstMedicine } = await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: { step: "how_often", answers: { for_whom: ["me"] } },
      firstMedicineKept: keptOmeprazol,
    });
    await button("Every few hours").click();
    await button("Continue").click();
    await expect.element(title("When is the first dose?")).toBeVisible();
    await textbox("Hours between doses").fill("");
    await button("Continue").click();
    await expect.element(page.getByRole("alert").first()).toBeVisible();
    await textbox("Hours between doses").fill("6");
    await button("Continue").click();
    await expect.element(title("How many are left?")).toBeVisible();
    await expect
      .poll(async () => (await firstMedicine.saved())?.schedules)
      .toMatchObject([{ kind: "interval", everyHours: 6, first: { time: "08:00", amount: 1 } }]);
  });

  test("ONB-1: when needed leaves out the times, and Continue with the count left empty keeps no stock", async () => {
    const { firstMedicine } = await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: { step: "how_often", answers: { for_whom: ["me"] } },
      firstMedicineKept: keptOmeprazol,
    });
    await button("Only when needed").click();
    await button("Continue").click();
    await expect.element(title("How many are left?")).toBeVisible();
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Step 5 of 11");
    await expect.element(page.getByText(/before (it runs|they run) out/)).not.toBeInTheDocument();
    await expect
      .element(page.getByText("Leave it empty if you don't want to count."))
      .toBeVisible();
    await page.getByRole("textbox", { name: "How many do you have? (optional)" }).fill("12");
    await page.getByRole("textbox", { name: "How many do you have? (optional)" }).fill("");
    await button("Continue").click();
    await expect.element(title("Tap Take")).toBeVisible();
    await expect
      .poll(() => firstMedicine.saved())
      .toMatchObject({ stock: null, schedules: [{ kind: "as_needed" }] });
    await button("Back").click();
    await button("Back").click();
    await expect.element(title("How often do you take it?")).toBeVisible();
  });

  test("ONB-1: a medicine taken when needed, with nothing counted, is shown back without a reminder or a stock warning", async () => {
    await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: {
        step: "reveal",
        answers: { ...answers, trouble: ["forgetting", "times", "stock", "unsure"] },
      },
      firstMedicineKept: keptWhenNeeded,
    });
    await expect.element(title("All set for when it's needed")).toBeVisible();
    await expect.element(page.getByText("When needed", { exact: true })).toBeVisible();
    await expect.element(page.getByText("As needed", { exact: true })).not.toBeInTheDocument();
    await expect
      .element(page.getByText("Every dose marked with the time it was taken"))
      .toBeVisible();
    await expect
      .element(page.getByText("A reminder on time, even with the app closed"))
      .not.toBeInTheDocument();
    await expect
      .element(page.getByText("Your day in order, one time after another"))
      .not.toBeInTheDocument();
    await expect.element(page.getByText("A heads-up before it runs out")).not.toBeInTheDocument();
  });

  test("ONB-1: a medicine taken when needed with a count is shown back with the count alone, never a heads-up before it runs out", async () => {
    await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: { step: "reveal", answers },
      firstMedicineKept: { ...keptWhenNeeded, stock: 20 },
    });
    await expect.element(title("All set for when it's needed")).toBeVisible();
    await expect.element(page.getByText("20 left", { exact: true })).toBeVisible();
    await expect.element(page.getByText(/heads-up before it runs out/)).not.toBeInTheDocument();
  });

  test("ONB-1: for a medicine taken when needed, what gets in the way is answered without a reminder, set times or a heads-up before it runs out", async () => {
    await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: { step: "trouble", answers: { for_whom: ["me"] } },
      firstMedicineKept: { ...keptWhenNeeded, stock: 20 },
    });
    await expect.element(title("What gets in the way most?")).toBeVisible();
    await checkbox("Running out").click();
    await checkbox("Forgetting doses").click();
    await checkbox("Mixing up the times").click();
    await expect.element(page.getByText("Capshug keeps count of what's left")).toBeVisible();
    await expect
      .element(page.getByText("Reminders on time for medicines with set times"))
      .toBeVisible();
    await expect
      .element(page.getByText("Your day in order, for medicines with set times"))
      .toBeVisible();
    await expect.element(page.getByText("A heads-up before it runs out")).not.toBeInTheDocument();
    await expect
      .element(page.getByText("A reminder on time, even with the app closed"))
      .not.toBeInTheDocument();
    await expect
      .element(page.getByText("Your day in order, one time after another"))
      .not.toBeInTheDocument();
  });

  const stockReplies = [
    "A heads-up before it runs out",
    "Count what's left and Capshug warns you before it runs out",
    "Capshug keeps count of what's left",
    "Count what's left and Capshug keeps track",
  ];

  test.each([
    [
      "on a schedule, counted",
      keptOmeprazol,
      30,
      "A heads-up before it runs out",
      "30 left, with a heads-up before it runs out",
    ],
    [
      "on a schedule, with nothing counted",
      keptOmeprazol,
      null,
      "Count what's left and Capshug warns you before it runs out",
      "Count what's left and Capshug warns you before it runs out",
    ],
    ["when needed, counted", keptWhenNeeded, 20, "Capshug keeps count of what's left", "20 left"],
    [
      "when needed, with nothing counted",
      keptWhenNeeded,
      null,
      "Count what's left and Capshug keeps track",
      "Count what's left and Capshug keeps track",
    ],
  ])(
    "ONB-1: running out, for a medicine %s, is answered on its step and shown back on the reveal without a promise it can't keep",
    async (_, medicine, stock, onStep, onReveal) => {
      await show(<OnboardingRoute />, {
        ...signedOut,
        onboardingLeftAt: { step: "trouble", answers: { for_whom: ["me"] } },
        firstMedicineKept: { ...medicine, stock },
      });
      await checkbox("Running out").click();
      await expect.element(page.getByText(onStep, { exact: true })).toBeVisible();
      for (const other of stockReplies.filter((reply) => reply !== onStep)) {
        await expect.element(page.getByText(other, { exact: true })).not.toBeInTheDocument();
      }
      await button("Continue").click();
      await button("YouTube").click();
      await button("Continue").click();
      await vi.advanceTimersByTimeAsync(2400);
      await button("Continue").click();
      await expect.element(page.getByText(onReveal, { exact: true })).toBeVisible();
      for (const other of stockReplies.filter((reply) => reply !== onReveal)) {
        await expect.element(page.getByText(other, { exact: true })).not.toBeInTheDocument();
      }
    },
  );

  test("a device that quit after the medicine with nothing kept goes back to the medicine", async () => {
    await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: { step: "trouble", answers: { for_whom: ["me"] } },
    });
    await expect.element(title("Which medicine do you take?")).toBeVisible();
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
    async (locale, asked, lead, friend, next, preparing) => {
      const { analytics } = await show(<OnboardingRoute />, {
        ...signedOut,
        locale,
        onboardingLeftAt: {
          step: "found_us",
          answers: { for_whom: ["me"], trouble: ["forgetting"] },
        },
        firstMedicineKept: keptOmeprazol,
      });
      await expect.element(title(asked)).toBeVisible();
      await expect.element(page.getByText(lead)).toBeVisible();
      await button(friend).click();
      await button(next).click();
      await expect.element(title(preparing)).toBeVisible();
      expect(analytics.read()).toEqual([
        viewed("found_us", "question", 9),
        answered("found_us", "friend_or_family"),
        viewed("preparing", "progress", 10),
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
      firstMedicineKept: keptOmeprazol,
    });
    await expect.element(title("Create your account to save your plan")).toBeVisible();
    await expect.element(button("Continue with Apple")).toBeVisible();
    await expect.poll(() => analytics.read()).toEqual([viewed("save_plan", "account", 12)]);
    expect(purchases.read()).toEqual([]);
  });

  test("a signed-in device that reached the paywall reopens on it, with Account to sign out", async () => {
    await show(<OnboardingRoute />, {
      subscribed: false,
      onboardingLeftAt: { ...atAccount, step: "paywall" },
      firstMedicineKept: keptOmeprazol,
    });
    await expect.element(page.getByRole("button", { name: "$3.99 a month" })).toBeVisible();
    await page.getByRole("button", { name: "Settings" }).click();
    expect(routerNavigations()).toEqual(["/account"]);
  });

  test("on the first run's paywall, a restore that finds nothing says so and keeps the first run going", async () => {
    const { analytics, onboarding } = await show(<OnboardingRoute />, {
      subscribed: false,
      onboardingLeftAt: { ...atAccount, step: "paywall" },
      firstMedicineKept: keptOmeprazol,
    });
    await button("Restore purchases").click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "Capshug doesn't see a subscription on this account yet. If you just subscribed, check again in a moment.",
      );
    const events = analytics.read().map((entry) => entry.event);
    expect(events).not.toContain("purchases_restored");
    expect(events).not.toContain("onboarding_completed");
    expect(await onboarding.saved()).toMatchObject({ step: "paywall" });
    expect(routerNavigations()).toEqual([]);
  });

  test("on the first run's paywall, Check again that finds a subscription finishes the first run, even when Today closes it before the reload ends", async () => {
    const { analytics, client, onboarding } = await show(<OnboardingOrElsewhere />, {
      subscribed: false,
      onboardingLeftAt: { ...atAccount, step: "paywall" },
      firstMedicineKept: keptOmeprazol,
    });
    await expect.element(page.getByRole("button", { name: "$3.99 a month" })).toBeVisible();
    client.subscribe();
    const release = client.holdNext("listMedicines");
    await page.getByRole("link", { name: "Already subscribed? Check again" }).click();
    await expect.element(page.getByText("Opened /")).toBeVisible();
    release();
    await expect
      .poll(() => analytics.read().map((entry) => entry.event))
      .toContain("onboarding_completed");
    expect(analytics.read()).toContainEqual({
      event: "subscription_checked",
      properties: { active: true },
    });
    expect(analytics.read().filter((entry) => entry.event === "onboarding_completed")).toHaveLength(
      1,
    );
    await expect.poll(() => onboarding.saved()).toBeNull();
    expect(routerNavigations()).toEqual([]);
  });

  test("on the first run's paywall, tapping Check again twice while the server answers sends each event once", async () => {
    const { analytics, client } = await show(<OnboardingOrElsewhere />, {
      subscribed: false,
      onboardingLeftAt: { ...atAccount, step: "paywall" },
      firstMedicineKept: keptOmeprazol,
    });
    await expect.element(page.getByRole("button", { name: "$3.99 a month" })).toBeVisible();
    client.subscribe();
    const release = client.holdNext("subscription");
    const checkAgain = page.getByRole("link", { name: "Already subscribed? Check again" });
    await checkAgain.click();
    await expect.element(checkAgain).toHaveAttribute("aria-disabled", "true");
    await checkAgain.click({ force: true });
    release();
    await expect.element(page.getByText("Opened /")).toBeVisible();
    await expect
      .poll(() => analytics.read().filter((entry) => entry.event === "onboarding_completed"))
      .toHaveLength(1);
    expect(analytics.read().filter((entry) => entry.event === "subscription_checked")).toEqual([
      { event: "subscription_checked", properties: { active: true } },
    ]);
  });

  test("signing in with Apple at the account step reports it as Apple and opens the paywall, with no email to confirm", async () => {
    const { analytics, purchases } = await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: atAccount,
      firstMedicineKept: keptOmeprazol,
    });
    await button("Continue with Apple").click();
    await expect.element(page.getByRole("button", { name: "$3.99 a month" })).toBeVisible();
    expect(analytics.read()).toContainEqual({
      event: "onboarding_account_completed",
      properties: { flow, step: "save_plan", method: "apple" },
    });
    expect(analytics.read()).toContainEqual(viewed("paywall", "paywall", 13));
    expect(purchases.read()).toEqual([]);
  });

  test("ACC-5: signing out forgets this device's answers and medicine, so the next person starts on the welcome", async () => {
    const { client, onboarding, firstMedicine } = await show(<AccountRoute />, {
      subscribed: false,
      onboardingLeftAt: { ...atAccount, step: "paywall" },
      firstMedicineKept: keptOmeprazol,
    });
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Sign out", exact: true })
      .click();
    await expect.poll(() => client.session()).toBeNull();
    expect(await onboarding.saved()).toBeNull();
    expect(await firstMedicine.saved()).toBeNull();
  });

  test("ACC-5: Use a different email on Check your email goes back to the account step, keeping the answers and the medicine", async () => {
    const { client, onboarding, firstMedicine } = await show(<OnboardingOrCheckEmail />, {
      subscribed: false,
      before: (client) => client.signUp({ email: "ana@exmaple.com", password: localPassword }),
      onboardingLeftAt: { ...atAccount, step: "paywall" },
      firstMedicineKept: keptOmeprazol,
    });
    await expect.element(page.getByText(/ana@exmaple\.com/)).toBeVisible();
    await page.getByRole("link", { name: "Use a different email" }).click();
    await expect.poll(() => client.session()).toBeNull();
    await expect.element(title("Create your account to save your plan")).toBeVisible();
    expect(await onboarding.saved()).toMatchObject({ answers });
    expect(await firstMedicine.saved()).toEqual(keptOmeprazol);
    await button("Back").click();
    await expect.element(page.getByText("Omeprazol", { exact: true }).first()).toBeVisible();
  });

  test("ACC-5: signing out over the first run's paywall opens the welcome for the next person", async () => {
    await show(<OnboardingWithSignOut />, {
      subscribed: false,
      onboardingLeftAt: { ...atAccount, step: "paywall" },
      firstMedicineKept: keptOmeprazol,
    });
    await expect.element(button("$3.99 a month")).toBeVisible();
    await button("Sign out from Account").click();
    await expect.element(title("Your medicines on time, without a doubt.")).toBeVisible();
    await expect.element(button("Settings")).not.toBeInTheDocument();
    await button("Get started").click();
    await button("For me").click();
    await button("Continue").click();
    await expect.element(title("Which medicine do you take?")).toBeVisible();
    await expect.element(textbox("Medicine name")).toHaveValue("");
  });

  test("speaks Portuguese, on a 24-hour phone", async () => {
    setUses24hourClock(true);
    await show(<OnboardingRoute />, { ...signedOut, locale: "pt-BR" });
    await expect.element(page.getByRole("link", { name: "Já tem conta? Entrar" })).toBeVisible();
    await button("Começar").click();
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Etapa 2 de 12");
    await button("Para mim").click();
    await button("Continuar").click();
    await textbox("Nome do remédio").fill("Losartana");
    await button("Continuar").click();
    await expect.element(button("Todo dia")).toHaveAttribute("aria-selected", "true");
    await button("Continuar").click();
    await button("Continuar").click();
    await button("Continuar").click();
    await button("Tomar Losartana").click();
    await expect.element(page.getByText("Tomado às 08:00")).toBeVisible();
  });

  test("#400: a subscribed account signing in at the account step opens Today, and the first run never completes", async () => {
    const { analytics } = await show(<OnboardingOrElsewhere />, {
      before: (client) => client.signOut(),
      onboardingLeftAt: atAccount,
      firstMedicineKept: keptOmeprazol,
    });
    await expect.element(title("Create your account to save your plan")).toBeVisible();
    await button("Sign in as you").click();
    await expect.element(page.getByText("Opened /")).toBeVisible();
    const events = analytics.read().map((entry) => entry.event);
    expect(events).not.toContain("onboarding_account_completed");
    expect(events).not.toContain("onboarding_completed");
    expect(routerNavigations()).toEqual([]);
  });
});
