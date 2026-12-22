import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import type { OnboardingEvent } from "../contracts/index.ts";
import { exampleFlow } from "../testing/example.ts";
import { useExampleOnboarding } from "./testing/example.tsx";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const radio = (name: string) => page.getByRole("radio", { name, exact: true });
const checkbox = (name: string) => page.getByRole("checkbox", { name, exact: true });
const heading = () => page.getByRole("heading", { level: 1 });
const flow = "example_first_run";

function viewed(step: string, kind: string, position: number) {
  return {
    event: "onboarding_step_viewed",
    properties: { flow, step, kind, position, step_count: 9 },
  };
}

function answered(step: string) {
  return { event: "onboarding_question_answered", properties: { flow, step } };
}

function answerValuesIn(events: readonly OnboardingEvent[]) {
  const options = exampleFlow.steps.flatMap((step) =>
    step.kind === "question" ? step.options : [],
  );
  const sent = JSON.stringify(events);
  return options.filter((option) => sent.includes(option));
}

describe("onboarding on the web", () => {
  const show = useExampleOnboarding();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function waitForProgress(goal: string) {
    await expect.element(heading()).toHaveTextContent(`Making your ${goal} list`);
    await expect.element(button("Continue")).not.toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(1000);
    await expect.element(page.getByText("Picking the first items")).toBeVisible();
    await expect.element(button("Continue")).not.toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(1000);
    await expect.element(page.getByText("Sorting them")).toBeVisible();
  }

  test("walks from the welcome through the account to the paywall, reporting each step without the answers", async () => {
    const { events, completions, device, signIn } = show();
    const progress = page.getByRole("progressbar");

    await expect.element(heading()).toHaveTextContent("Lists that keep up with you");
    await expect.element(page.getByText("Set up in a minute.")).toBeVisible();
    await expect.element(progress).not.toBeInTheDocument();
    await expect.element(button("Back")).not.toBeInTheDocument();
    await expect.element(button("Continue")).not.toBeInTheDocument();
    await button("Get started").click();

    await expect.element(page.getByText("Demo list")).toBeVisible();
    await expect.element(progress).toHaveAttribute("aria-valuetext", "Step 2 of 9");
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("What's your first list for?");
    await button("Continue").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Pick one to go on.");
    await radio("Packing").click();
    await expect.element(radio("Packing")).toBeChecked();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("Good pick");
    await expect.element(page.getByText("goal_tip for packing")).toBeVisible();
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("Who shares it with you?");
    for (const name of ["Partner", "Family", "Friends"]) await checkbox(name).click();
    await button("Continue").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Pick up to 2.");
    await checkbox("Friends").click();
    await expect.element(checkbox("Friends")).not.toBeChecked();
    await button("Continue").click();

    await waitForProgress("packing");
    await expect.element(progress).toHaveAttribute("aria-valuetext", "Step 6 of 9");
    await expect.element(button("Back")).toBeInTheDocument();
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("Your first list is ready");
    await expect.element(page.getByText("packing for partner and family")).toBeVisible();

    await button("Back").click();
    await expect.element(heading()).toHaveTextContent("Who shares it with you?");
    await expect.element(checkbox("Partner")).toBeChecked();
    await expect.element(checkbox("Family")).toBeChecked();
    await button("Back").click();
    await button("Back").click();
    await expect.element(radio("Packing")).toBeChecked();
    await radio("Groceries").click();
    await button("Continue").click();
    await button("Continue").click();
    await button("Continue").click();

    await waitForProgress("groceries");
    await button("Continue").click();
    await expect.element(page.getByText("groceries for partner and family")).toBeVisible();
    await button("Keep this list").click();

    await expect.element(heading()).toHaveTextContent("Save your list");
    await expect.element(page.getByText("Create your account to keep it.")).toBeVisible();
    await expect.element(page.getByText("Account for groceries")).toBeVisible();
    await expect.element(progress).toHaveAttribute("aria-valuetext", "Step 8 of 9");
    await expect.element(button("Continue")).not.toBeInTheDocument();
    await button("Continue with Google").click();
    expect(device.saved).toEqual({
      step: "save_list",
      answers: { goal: ["groceries"], shared_with: ["partner", "family"] },
      method: "google",
    });
    await expect.element(heading()).toHaveTextContent("Save your list");

    signIn();
    await expect.element(page.getByText("Paywall for groceries")).toBeVisible();
    await expect.element(button("Back")).not.toBeInTheDocument();
    await expect.element(progress).toHaveAttribute("aria-valuetext", "Step 9 of 9");
    expect(completions).toEqual([]);
    await button("Subscribe").click();
    await button("Subscribe").click();
    await expect
      .poll(() => completions)
      .toEqual([{ goal: ["groceries"], shared_with: ["partner", "family"] }]);

    expect(events).toEqual([
      { event: "onboarding_started", properties: { flow, step_count: 9 } },
      viewed("promise", "promise", 1),
      viewed("demo", "demo", 2),
      viewed("goal", "question", 3),
      answered("goal"),
      viewed("goal_tip", "tip", 4),
      viewed("shared_with", "question", 5),
      answered("shared_with"),
      viewed("building", "progress", 6),
      viewed("first_list", "reveal", 7),
      viewed("shared_with", "question", 5),
      viewed("goal_tip", "tip", 4),
      viewed("goal", "question", 3),
      answered("goal"),
      viewed("goal_tip", "tip", 4),
      viewed("shared_with", "question", 5),
      answered("shared_with"),
      viewed("building", "progress", 6),
      viewed("first_list", "reveal", 7),
      viewed("save_list", "account", 8),
      {
        event: "onboarding_account_completed",
        properties: { flow, step: "save_list", method: "google" },
      },
      viewed("paywall", "paywall", 9),
      { event: "onboarding_completed", properties: { flow } },
    ]);
    expect(answerValuesIn(events)).toEqual([]);
  });

  test("each step opens at its top, and a problem on the same step doesn't scroll", async () => {
    document.body.style.minHeight = "3000px";
    const press = () => (button("Continue").element() as HTMLButtonElement).click();
    try {
      show();
      await button("Get started").click();
      await expect.element(button("Continue")).toBeInTheDocument();
      window.scrollTo(0, 300);
      press();
      await expect.element(heading()).toHaveTextContent("What's your first list for?");
      expect(window.scrollY).toBe(0);

      window.scrollTo(0, 200);
      press();
      await expect.element(page.getByRole("alert")).toHaveTextContent("Pick one to go on.");
      expect(window.scrollY).toBe(200);
    } finally {
      document.body.style.minHeight = "";
    }
  });

  test("speaks Portuguese with the product's words", async () => {
    show({ locale: "pt-BR" });
    await expect.element(heading()).toHaveTextContent("Listas que acompanham você");
    await expect.element(button("Já tenho conta")).toBeVisible();
    await button("Começar").click();
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Etapa 2 de 9");
    await button("Continuar").click();
    await button("Continuar").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Escolha uma para continuar.");
    await button("Voltar").click();
    await expect.element(heading()).toHaveTextContent("Marque e ela se move");
    await expect.element(button("Pular")).toBeVisible();
  });

  test("lets people with an account leave from the welcome without a question", async () => {
    const { events, device } = show();
    await button("I already have an account").click();
    expect(device.signIns).toBe(1);
    expect(device.saved).toBeNull();
    await expect.element(heading()).toHaveTextContent("Lists that keep up with you");
    expect(events.map((event) => event.event)).toEqual([
      "onboarding_started",
      "onboarding_step_viewed",
    ]);
  });

  test("skipping goes to the account step, never past it, with the answers so far", async () => {
    const { events } = show();
    await button("Get started").click();
    await button("Continue").click();
    await radio("Chores").click();
    await button("Continue").click();
    await button("Skip").click();

    await expect.element(heading()).toHaveTextContent("Save your list");
    await expect.element(page.getByText("Account for chores")).toBeVisible();
    await expect.element(button("Skip")).not.toBeInTheDocument();
    expect(events).toEqual([
      { event: "onboarding_started", properties: { flow, step_count: 9 } },
      viewed("promise", "promise", 1),
      viewed("demo", "demo", 2),
      viewed("goal", "question", 3),
      answered("goal"),
      viewed("goal_tip", "tip", 4),
      { event: "onboarding_skipped", properties: { flow, step: "goal_tip", position: 4 } },
      viewed("save_list", "account", 8),
    ]);
    expect(answerValuesIn(events)).toEqual([]);
  });

  test("reopens where the device left off, and only an account gets past the account step", async () => {
    const { events, device, reopen } = show();
    await button("Get started").click();
    await button("Continue").click();
    await radio("Packing").click();
    expect(device.saved).toEqual({ step: "goal", answers: { goal: ["packing"] } });

    reopen();
    await expect.poll(() => events.length).toBe(5);
    await expect.element(heading()).toHaveTextContent("What's your first list for?");
    await expect.element(radio("Packing")).toBeChecked();

    device.saved = {
      step: "paywall",
      answers: { goal: ["packing"], shared_with: ["family"] },
      method: "email",
    };
    reopen();
    await expect.element(heading()).toHaveTextContent("Save your list");
    await expect.element(page.getByText("Account for packing")).toBeVisible();

    device.saved = { ...device.saved, step: "save_list" };
    reopen({ signedIn: true });
    await expect.element(page.getByText("Paywall for packing")).toBeVisible();
    expect(events.slice(4)).toEqual([
      viewed("goal", "question", 3),
      viewed("save_list", "account", 8),
      viewed("save_list", "account", 8),
      {
        event: "onboarding_account_completed",
        properties: { flow, step: "save_list", method: "email" },
      },
      viewed("paywall", "paywall", 9),
    ]);
    expect(events.filter((event) => event.event === "onboarding_started")).toHaveLength(1);
  });

  test("the account step's heading follows the form: signing in never talks about creating an account", async () => {
    show({ saved: { step: "save_list", answers: { goal: ["packing"], shared_with: ["family"] } } });
    await expect.element(heading()).toHaveTextContent("Save your list");
    await button("I already have an account").click();
    await expect.element(heading()).toHaveTextContent("Sign in to see your lists");
    await expect.element(page.getByText("They're on every device.")).toBeVisible();
    expect(page.getByText(/create your account/i).elements()).toEqual([]);
  });

  test("signing out over the paywall starts the next person on the welcome, or keeps the account step while the device remembers it", async () => {
    const { events, device, signOut, reopen } = show({
      saved: { step: "paywall", answers: { goal: ["packing"], shared_with: ["family"] } },
    });
    reopen({ signedIn: true });
    await expect.element(page.getByText("Paywall for packing")).toBeVisible();

    signOut({ forget: true });
    await expect.element(heading()).toHaveTextContent("Lists that keep up with you");
    await expect
      .poll(() => events.at(-1))
      .toMatchObject({ properties: { step: "promise", kind: "promise" } });

    device.saved = { step: "paywall", answers: { goal: ["packing"], shared_with: ["family"] } };
    reopen({ signedIn: true });
    await expect.element(page.getByText("Paywall for packing")).toBeVisible();
    signOut({ forget: false });
    await expect.element(heading()).toHaveTextContent("Save your list");
  });
});
