import { Keyboard } from "react-native";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useExampleOnboarding } from "./testing/example.tsx";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const checkbox = (name: string) => page.getByRole("checkbox", { name, exact: true });
const heading = () => page.getByRole("heading");
const pinned = (name: string) =>
  page.getByTestId("keyboard-sticky").getByRole("button", { name, exact: true });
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

describe("onboarding on the phone", () => {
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

  test("walks from the welcome through the account to the paywall and reports each step", async () => {
    const { events, completions, device, signIn } = show();
    const progress = page.getByRole("progressbar");

    await expect.element(heading()).toHaveTextContent("Lists that keep up with you");
    await expect.element(progress).not.toBeInTheDocument();
    await expect.element(button("Back")).not.toBeInTheDocument();
    await expect.element(button("I already have an account")).toBeVisible();
    await pinned("Get started").click();

    await expect.element(page.getByText("Demo list")).toBeVisible();
    await expect.element(progress).toHaveAttribute("aria-valuetext", "Step 2 of 9");
    await pinned("Continue").click();

    await expect.element(heading()).toHaveTextContent("What's your first list for?");
    await pinned("Continue").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Pick one to go on.");
    await button("Packing").click();
    await expect.element(button("Packing")).toHaveAttribute("aria-selected", "true");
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
    await pinned("Continue").click();

    await expect.element(heading()).toHaveTextContent("Your first list is ready");
    await expect.element(page.getByText("packing for partner and family")).toBeVisible();
    await expect.element(button("Continue")).not.toBeInTheDocument();
    await pinned("Keep this list").click();

    await expect.element(heading()).toHaveTextContent("Save your list");
    await expect.element(page.getByText("Account for packing")).toBeVisible();
    await expect.element(progress).toHaveAttribute("aria-valuetext", "Step 8 of 9");
    const scrolling = page.getByTestId("keyboard-aware-scroll");
    await expect.element(scrolling.getByText("Account for packing")).toBeVisible();
    await expect.element(scrolling.getByRole("progressbar")).not.toBeInTheDocument();
    await expect.element(scrolling.getByRole("button", { name: "Back" })).not.toBeInTheDocument();
    await expect.element(button("Continue")).not.toBeInTheDocument();
    await button("Back").click();
    await expect.element(heading()).toHaveTextContent("Your first list is ready");
    await expect.element(page.getByText("packing for partner and family")).toBeVisible();
    await pinned("Keep this list").click();
    await button("Continue with Apple").click();
    expect(device.saved).toEqual({
      step: "save_list",
      answers: { goal: ["packing"], shared_with: ["partner", "family"] },
      method: "apple",
    });

    signIn();
    await expect.element(page.getByText("Paywall for packing")).toBeVisible();
    await expect.element(progress).toHaveAttribute("aria-valuetext", "Step 9 of 9");
    await expect.element(button("Back")).not.toBeInTheDocument();
    expect(completions).toEqual([]);
    await button("Subscribe").click();
    await button("Subscribe").click();
    await expect
      .poll(() => completions)
      .toEqual([{ goal: ["packing"], shared_with: ["partner", "family"] }]);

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
      viewed("save_list", "account", 8),
      viewed("first_list", "reveal", 7),
      viewed("save_list", "account", 8),
      {
        event: "onboarding_account_completed",
        properties: { flow, step: "save_list", method: "apple" },
      },
      viewed("paywall", "paywall", 9),
      { event: "onboarding_completed", properties: { flow } },
    ]);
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

  test("Back returns to the question with its answer still picked", async () => {
    show();
    await pinned("Get started").click();
    await pinned("Continue").click();
    await button("Packing").click();
    await pinned("Continue").click();
    await expect.element(heading()).toHaveTextContent("Good pick");

    await button("Back").click();
    await expect.element(heading()).toHaveTextContent("What's your first list for?");
    await expect.element(button("Packing")).toHaveAttribute("aria-selected", "true");
    await pinned("Continue").click();
    await expect.element(page.getByText("goal_tip for packing")).toBeVisible();
  });

  test("lets people with an account or an invitation leave from the welcome without a question", async () => {
    const { device } = show();
    await button("I already have an account").click();
    expect(device.signIns).toBe(1);
    expect(device.saved).toBeNull();
  });

  test("skipping goes to the account step, never past it, with the answers so far", async () => {
    const { events } = show();
    await button("Get started").click();
    await button("Continue").click();
    await button("Chores").click();
    await button("Continue").click();
    await button("Skip").click();

    await expect.element(heading()).toHaveTextContent("Save your list");
    await expect.element(page.getByText("Account for chores")).toBeVisible();
    expect(events.slice(-2)).toEqual([
      { event: "onboarding_skipped", properties: { flow, step: "goal_tip", position: 4 } },
      viewed("save_list", "account", 8),
    ]);
  });

  test("reopens where the device left off, and only an account gets past the account step", async () => {
    const { events, device, reopen } = show({
      saved: { step: "paywall", answers: { goal: ["packing"], shared_with: ["family"] } },
    });
    await expect.element(heading()).toHaveTextContent("Save your list");
    await expect.poll(() => events).toEqual([viewed("save_list", "account", 8)]);

    reopen({ signedIn: true });
    await expect.element(page.getByText("Paywall for packing")).toBeVisible();
    expect(device.saved).toMatchObject({ step: "paywall" });
  });

  test("the account step's heading follows the form: signing in never talks about creating an account", async () => {
    show({ saved: { step: "save_list", answers: { goal: ["packing"], shared_with: ["family"] } } });
    await expect.element(heading()).toHaveTextContent("Save your list");
    await expect.element(page.getByText("Create your account to keep it.")).toBeVisible();
    await button("I already have an account").click();
    await expect.element(heading()).toHaveTextContent("Sign in to see your lists");
    await expect.element(page.getByText("They're on every device.")).toBeVisible();
    expect(page.getByText(/create your account/i).elements()).toEqual([]);
    await button("Create an account").click();
    await expect.element(heading()).toHaveTextContent("Save your list");
  });

  test("the account step's heading follows the form in Portuguese", async () => {
    show({
      locale: "pt-BR",
      saved: { step: "save_list", answers: { goal: ["packing"], shared_with: ["family"] } },
    });
    await button("I already have an account").click();
    await expect.element(heading()).toHaveTextContent("Entre para ver suas listas");
    await expect.element(page.getByText("Elas ficam em todo aparelho.")).toBeVisible();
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

  test("moving to another step starts back at the top and dismisses the keyboard", async () => {
    const dismiss = vi.spyOn(Keyboard, "dismiss");
    show();
    const scrollView = () =>
      page.getByTestId("keyboard-aware-scroll").getByTestId("scroll-view").element();
    await expect.element(heading()).toHaveTextContent("Lists that keep up with you");
    const firstScroll = scrollView();
    firstScroll.scrollTop = 120;

    await pinned("Get started").click();
    await expect.element(page.getByText("Demo list")).toBeVisible();
    expect(scrollView()).not.toBe(firstScroll);
    expect(scrollView().scrollTop).toBe(0);
    expect(dismiss).toHaveBeenCalledTimes(1);

    const secondScroll = scrollView();
    secondScroll.scrollTop = 90;
    await button("Back").click();
    await expect.element(heading()).toHaveTextContent("Lists that keep up with you");
    expect(scrollView()).not.toBe(secondScroll);
    expect(scrollView().scrollTop).toBe(0);
    expect(dismiss).toHaveBeenCalledTimes(2);
  });
});
