import { useSession, useSignIn } from "@capshug/client";
import type { CreateMedicine } from "@capshug/contracts";
import { localPassword } from "@quintal/auth/client/local";
import { Pressable, Text } from "react-native";
import { setRegionCode } from "@quintal/mobile-testing/expo-localization";
import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import OnboardingRoute from "../../app/onboarding.tsx";
import { EntryGate } from "../paywall/entry-gate.tsx";
import { onboardingRoute } from "./route.ts";
import { useTestScreen } from "../../testing/screen.tsx";

const flow = "capshug_first_run";
const steps = 13;
const button = (name: string) => page.getByRole("button", { name, exact: true });
const checkbox = (name: string) => page.getByRole("checkbox", { name, exact: true });
const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });
const agree =
  "I agree that Capshug can store my medicines and doses to remind me and show my history.";
const title = (name: string) => page.getByRole("heading", { name, exact: true });

async function careForYourself() {
  await expect.element(title("Who are the medicines for?")).toBeVisible();
  await button("For me").click();
  await button("Continue").click();
}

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

beforeEach(() => {
  setRegionCode("BR");
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  vi.setSystemTime(new Date("2026-12-09T15:00:00.000Z"));
});

afterEach(() => {
  setRegionCode("US");
  vi.useRealTimers();
});

describe("Capshug's first run on the phone", () => {
  const { show } = useTestScreen();
  beforeEach(() => setRouterHistory({ routeHeaderShown: onboardingRoute.headerShown }));
  const signedOut = {
    subscribed: false,
    before: (client: { signOut(): Promise<unknown> }) => client.signOut(),
  };
  const answers = { trouble: ["forgetting"], found_us: ["google"] };
  const atAccount = { step: "save_plan", answers };

  test("ONB-1: sets up someone's own medicine, lets them take it once, shows it back and reaches the paywall, reporting each step with how they found Capshug and nothing about the medicine", async () => {
    const { client, analytics, onboarding, firstMedicine, purchases } = await show(
      <OnboardingRoute />,
      signedOut,
    );

    await expect.element(title("Your medicines on time, without a doubt.")).toBeVisible();
    await expect.element(title("0 of 3 taken")).toBeVisible();
    await expect.element(page.getByRole("progressbar")).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Settings" })).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("button", { name: "I already have an account" }))
      .toBeVisible();
    await button("Get started").click();

    await expect.element(title("Who are the medicines for?")).toBeVisible();
    await button("Continue").click();
    await expect.element(page.getByText("Pick one to go on.")).toBeVisible();
    await careForYourself();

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
    await page.getByRole("textbox", { name: "How many are left? (optional)" }).fill("30");
    await expect.element(page.getByText("30 pills left").first()).toBeVisible();
    await button("Continue").click();

    await expect.element(title("Tap Take")).toBeVisible();
    await button("Continue").click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Tap Take to see how it works.");
    await button("Take Omeprazol").click();
    await expect.element(title("That's it, every day.")).toBeVisible();
    await expect.element(page.getByText(/^Taken at 8:00\sAM$/)).toBeVisible();
    await expect.element(page.getByLabelText("29 pills left")).toBeInTheDocument();
    await button("Continue").click();

    await expect.element(title("What gets in the way most?")).toBeVisible();
    await button("Continue").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Pick one to go on.");
    await checkbox("Running out").click();
    await expect.element(page.getByText("A heads-up before it runs out")).toBeVisible();
    await button("Continue").click();

    await expect.element(title("How did you find Capshug?")).toBeVisible();
    await expect
      .element(page.getByText("Capshug is made by one person, so this really helps."))
      .toBeVisible();
    await button("YouTube").click();
    await button("Continue").click();

    await expect
      .element(page.getByRole("heading", { name: /^Your 8:00\sAM reminder is ready$/u }))
      .toBeVisible();
    await expect.element(page.getByText(/^Every day at 8:00\sAM/)).toBeVisible();
    await expect
      .element(page.getByText("30 pills left, with a heads-up before it runs out"))
      .toBeVisible();
    await expect.element(page.getByText("A heads-up before it runs out")).not.toBeInTheDocument();
    await button("Continue").click();

    await expect.element(title("Create your account to save your medicines")).toBeVisible();
    expect(await onboarding.saved()).toEqual({
      step: "save_plan",
      answers: { trouble: ["stock"], found_us: ["youtube"] },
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
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Tick the box to create your account.");
    expect(await client.session()).toBeNull();
    await checkbox(agree).click();
    await button("Create account").click();
    await expect.element(title("Check your email")).toBeVisible();
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Step 12 of 13");
    expect(await onboarding.saved()).toMatchObject({ step: "confirm_email", method: "email" });
    await button("I've confirmed").click();
    await expect
      .element(page.getByText("Not confirmed yet. Check your spam folder or resend the link."))
      .toBeVisible();
    await client.openLink(client.lastEmail("ana@example.com", "verify_email")!.link);
    await button("I've confirmed").click();

    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Step 12 of 12");
    await page.getByRole("button", { name: "$19.99 a year, first week free" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    expect(await onboarding.saved()).toBeNull();

    await expect
      .poll(() => analytics.read().filter((entry) => entry.event !== "signed_in"))
      .toEqual([
        { event: "onboarding_started", properties: { flow, step_count: steps } },
        viewed("promise", "promise", 1),
        viewed("for_whom", "form", 2),
        viewed("medicine", "form", 3),
        viewed("how_often", "form", 4),
        viewed("times", "form", 5),
        viewed("stock", "form", 6),
        viewed("take", "demo", 7),
        viewed("trouble", "question", 8),
        answered("trouble"),
        viewed("found_us", "question", 9),
        answered("found_us", "youtube"),
        viewed("reveal", "reveal", 10),
        viewed("save_plan", "account", 11),
        {
          event: "onboarding_account_completed",
          properties: { flow, step: "save_plan", method: "email" },
        },
        viewed("confirm_email", "confirm", 12),
        viewed("paywall", "paywall", 13),
        { event: "purchase_started", properties: { period: "yearly" } },
        { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
        { event: "onboarding_completed", properties: { flow } },
        { event: "medicine_added", properties: { created_via: "manual" } },
        { event: "notifications_answered", properties: { allowed: true } },
      ]);
    const sent = JSON.stringify(analytics.readAll());
    expect(sent).not.toMatch(/Omeprazol|08:00|ana@example\.com/);
    expect(analytics.read().filter((entry) => "answer" in entry.properties)).toEqual([
      answered("found_us", "youtube"),
    ]);
  });

  test("ONB-1: the form picked under the name sets the dose unit, the count and the pack on the later steps", async () => {
    const { firstMedicine } = await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: { step: "medicine", answers: {} },
    });
    await careForYourself();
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
    await page.getByRole("textbox", { name: "How much is left, in drops? (optional)" }).fill("200");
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

  test("on the first run's paywall, a purchase the server can't see yet says so and keeps the plans, and checking again opens Today", async () => {
    const { client } = await show(<OnboardingOrElsewhere />, {
      subscribed: false,
      onboardingLeftAt: { ...atAccount, step: "paywall" },
      firstMedicineKept: keptOmeprazol,
    });
    const check = vi
      .spyOn(client, "subscription")
      .mockResolvedValue({ active: false, expiresAt: null });
    await page.getByRole("button", { name: "$3.99 a month" }).click();
    const said =
      "Capshug doesn't see a subscription on this account yet. If you just subscribed, check again in a moment.";
    await expect.element(page.getByRole("alert")).toHaveTextContent(said);
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    await expect.element(page.getByRole("alert")).toHaveTextContent(said);
    check.mockRestore();
    await page.getByRole("button", { name: "I already subscribed" }).click();
    await expect.element(page.getByText("Opened /")).toBeVisible();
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
    await page.getByRole("button", { name: "I already subscribed" }).click();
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

  test("signing in with Apple at the account step reports it as Apple and opens the paywall, with no email to confirm", async () => {
    const { analytics, purchases } = await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: atAccount,
      firstMedicineKept: keptOmeprazol,
    });
    await checkbox(agree).click();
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
    const { client, onboarding, firstMedicine } = await show(
      <>
        <OnboardingRoute />
        <AccountRoute />
      </>,
      {
        subscribed: false,
        onboardingLeftAt: { ...atAccount, step: "paywall" },
        firstMedicineKept: keptOmeprazol,
      },
    );
    await expect.element(button("$3.99 a month")).toBeVisible();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Sign out", exact: true })
      .click();
    await expect.poll(() => client.session()).toBeNull();
    expect(await onboarding.saved()).toBeNull();
    expect(await firstMedicine.saved()).toBeNull();
    await button("Get started").click();
    await careForYourself();
    await expect.element(textbox("Medicine name")).toHaveValue("");
  });

  test("PPL-2: someone else's first medicine keeps their name through the steps and after closing the app, and changing to For me drops it", async () => {
    const { firstMedicine } = await show(<OnboardingRoute />, {
      ...signedOut,
      onboardingLeftAt: { step: "times", answers: {} },
      firstMedicineKept: {
        ...keptOmeprazol,
        person: { id: "00000000-0000-4000-8000-0000000000d1", name: "Mom" },
      },
    });
    await expect.element(title("What time does Mom take it?")).toBeVisible();
    await expect.element(page.getByText("Mom: time to take Omeprazol")).toBeVisible();
    await button("Back").click();
    await expect.element(title("How often does Mom take it?")).toBeVisible();
    await button("Back").click();
    await expect.element(title("Which medicine does Mom take?")).toBeVisible();
    await button("Back").click();
    await expect.element(textbox("What do you call this person?")).toHaveValue("Mom");
    await textbox("What do you call this person?").fill("");
    expect((await firstMedicine.saved())?.person?.name).not.toBe("");
    await careForYourself();
    await expect.element(title("Which medicine do you take?")).toBeVisible();
    await expect.poll(async () => (await firstMedicine.saved())?.person).toBeUndefined();
    expect((await firstMedicine.saved())?.name).toBe("Omeprazol");
  });

  test("#400: a subscribed account signing in at the account step opens Today, and the first run never completes", async () => {
    const { analytics } = await show(<OnboardingOrElsewhere />, {
      before: (client) => client.signOut(),
      onboardingLeftAt: atAccount,
      firstMedicineKept: keptOmeprazol,
    });
    await expect.element(title("Create your account to save your medicines")).toBeVisible();
    await button("Sign in as you").click();
    await expect.element(page.getByText("Opened /")).toBeVisible();
    const events = analytics.read().map((entry) => entry.event);
    expect(events).not.toContain("onboarding_account_completed");
    expect(events).not.toContain("onboarding_completed");
    expect(routerNavigations()).toEqual([]);
  });
});
