import { setUses24hourClock } from "@quintal/mobile-testing/expo-localization";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import OnboardingRoute from "../../app/onboarding.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const flow = "capshug_first_run";
const button = (name: string) => page.getByRole("button", { name, exact: true });
const heading = () => page.getByRole("heading").first();

function viewed(step: string, kind: string, position: number) {
  return {
    event: "onboarding_step_viewed",
    properties: { flow, step, kind, position, step_count: 7 },
  };
}

function answered(step: string) {
  return { event: "onboarding_question_answered", properties: { flow, step } };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Capshug's onboarding on the phone", () => {
  const { show } = useTestScreen();

  test("ONB-1: walks a new account from the promise to the paywall, reporting each step without the answers", async () => {
    const { client, analytics, firstRun } = await show(<OnboardingRoute />, {
      subscribed: false,
      onboarded: false,
    });

    await expect
      .element(heading())
      .toHaveTextContent("Never wonder if you already took your medicine");
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("Tap Take and watch the pack empty");
    await expect.element(page.getByText("Time to take Losartana")).toBeVisible();
    await button("Take").click();
    await expect.element(page.getByText(/^Taken at 8:00\sAM$/)).toBeVisible();
    await expect.element(page.getByLabelText("Blister pack with 9 of 10 left")).toBeInTheDocument();
    await expect.element(page.getByText("Time to take Losartana")).not.toBeInTheDocument();
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("How many daily medicines do you track?");
    await button("Continue").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Pick one to go on.");
    await button("For someone I care for").click();
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("What trips you up most?");
    await button("Running out of stock").click();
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
          "Each blister pack empties as you take your doses, and Capshug tells you when to refill.",
        ),
      )
      .toBeVisible();
    await expect
      .element(
        page.getByText(
          "Add their medicines to your account and keep track of every dose for them.",
        ),
      )
      .toBeVisible();
    expect(await firstRun.firstRun.onboarded()).toBe(false);
    await button("Continue").click();

    await page.getByRole("button", { name: "$39.99 a year, first week free" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    expect(await firstRun.firstRun.onboarded()).toBe(true);

    await expect
      .poll(() => analytics.read())
      .toEqual([
        { event: "onboarding_started", properties: { flow, step_count: 7 } },
        viewed("promise", "promise", 1),
        viewed("demo", "demo", 2),
        viewed("medicines", "question", 3),
        answered("medicines"),
        viewed("trouble", "question", 4),
        answered("trouble"),
        viewed("preparing", "progress", 5),
        viewed("reveal", "reveal", 6),
        viewed("paywall", "paywall", 7),
        { event: "purchase_started", properties: { period: "yearly" } },
        { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
        { event: "onboarding_completed", properties: { flow } },
      ]);
    expect(JSON.stringify(analytics.read())).not.toMatch(/caregiver|stock|forgetting|times/);
  });

  test("remembers it reached the paywall, so a person who leaves there skips onboarding next time", async () => {
    const { firstRun } = await show(<OnboardingRoute />, { subscribed: false, onboarded: false });
    await button("Continue").click();
    await button("Continue").click();
    await button("1–2").click();
    await button("Continue").click();
    await button("Forgetting doses").click();
    await button("Continue").click();
    await vi.advanceTimersByTimeAsync(2400);
    await button("Continue").click();
    await expect
      .element(
        page.getByText(
          "Capshug reminds you when each dose is due, and again 30 minutes later if you haven't taken it.",
        ),
      )
      .toBeVisible();
    await button("Continue").click();
    await expect.element(page.getByRole("button", { name: "$5.99 a month" })).toBeVisible();
    await expect.poll(() => firstRun.onboarded()).toBe(true);
  });

  test("opens Account from any step, so people can sign out", async () => {
    await show(<OnboardingRoute />, { subscribed: false, onboarded: false });
    await page.getByRole("button", { name: "Account" }).click();
    expect(routerNavigations()).toEqual(["/account"]);
  });

  test("speaks Portuguese, on a 24-hour phone", async () => {
    setUses24hourClock(true);
    await show(<OnboardingRoute />, { subscribed: false, onboarded: false, locale: "pt-BR" });
    await expect
      .element(heading())
      .toHaveTextContent("Nunca mais fique na dúvida se já tomou seu remédio");
    await button("Continuar").click();
    await button("Tomar").click();
    await expect.element(page.getByText("Tomado às 08:00")).toBeVisible();
    await button("Continuar").click();
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Etapa 3 de 6");
    await expect.element(button("Para alguém de quem eu cuido")).toBeVisible();
  });
});
