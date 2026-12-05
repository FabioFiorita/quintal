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
    properties: { flow, step, kind, position, step_count: 7 },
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

  async function waitForProgress() {
    await expect.element(heading()).toHaveTextContent("Making your list");
    await expect.element(button("Continue")).not.toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(1000);
    await expect.element(page.getByText("Picking the first items")).toBeVisible();
    await expect.element(button("Continue")).not.toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(1000);
    await expect.element(page.getByText("Sorting them")).toBeVisible();
  }

  test("walks from the promise to the paywall and reports each step without the answers", async () => {
    const { events, completions } = show();
    const progress = page.getByRole("progressbar");

    await expect.element(heading()).toHaveTextContent("Lists that keep up with you");
    await expect.element(page.getByText("Set up in a minute.")).toBeVisible();
    await expect.element(progress).toHaveAttribute("aria-valuetext", "Step 1 of 6");
    await expect.element(button("Back")).not.toBeInTheDocument();
    await button("Continue").click();

    await expect.element(page.getByText("Demo list")).toBeVisible();
    await expect.element(progress).toHaveAttribute("aria-valuetext", "Step 2 of 6");
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("What's your first list for?");
    await button("Continue").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Pick one to go on.");
    await radio("Packing").click();
    await expect.element(radio("Packing")).toBeChecked();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("Who shares it with you?");
    for (const name of ["Partner", "Family", "Friends"]) await checkbox(name).click();
    await button("Continue").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Pick up to 2.");
    await checkbox("Friends").click();
    await expect.element(checkbox("Friends")).not.toBeChecked();
    await button("Continue").click();

    await waitForProgress();
    await expect.element(progress).toHaveAttribute("aria-valuetext", "Step 5 of 6");
    await expect.element(button("Back")).toBeInTheDocument();
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("Your first list is ready");
    await expect.element(page.getByText("packing for partner and family")).toBeVisible();

    await button("Back").click();
    await expect.element(heading()).toHaveTextContent("Who shares it with you?");
    await expect.element(checkbox("Partner")).toBeChecked();
    await expect.element(checkbox("Family")).toBeChecked();
    await button("Back").click();
    await expect.element(radio("Packing")).toBeChecked();
    await radio("Groceries").click();
    await button("Continue").click();
    await button("Continue").click();

    await waitForProgress();
    await button("Continue").click();
    await expect.element(page.getByText("groceries for partner and family")).toBeVisible();
    await button("Continue").click();

    await expect.element(page.getByText("Paywall for groceries")).toBeVisible();
    await expect.element(button("Back")).not.toBeInTheDocument();
    await expect.element(page.getByRole("progressbar")).not.toBeInTheDocument();
    expect(completions).toEqual([]);
    await button("Subscribe").click();
    await button("Subscribe").click();
    await expect
      .poll(() => completions)
      .toEqual([{ goal: ["groceries"], shared_with: ["partner", "family"] }]);

    expect(events).toEqual([
      { event: "onboarding_started", properties: { flow, step_count: 7 } },
      viewed("promise", "promise", 1),
      viewed("demo", "demo", 2),
      viewed("goal", "question", 3),
      answered("goal"),
      viewed("shared_with", "question", 4),
      answered("shared_with"),
      viewed("building", "progress", 5),
      viewed("first_list", "reveal", 6),
      viewed("shared_with", "question", 4),
      viewed("goal", "question", 3),
      answered("goal"),
      viewed("shared_with", "question", 4),
      answered("shared_with"),
      viewed("building", "progress", 5),
      viewed("first_list", "reveal", 6),
      viewed("paywall", "paywall", 7),
      { event: "onboarding_completed", properties: { flow } },
    ]);
    expect(answerValuesIn(events)).toEqual([]);
  });

  test("speaks Portuguese with the product's words", async () => {
    show({ locale: "pt-BR" });
    await expect.element(heading()).toHaveTextContent("Listas que acompanham você");
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Etapa 1 de 6");
    await button("Continuar").click();
    await button("Continuar").click();
    await button("Continuar").click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Escolha uma para continuar.");
    await button("Voltar").click();
    await expect.element(heading()).toHaveTextContent("Marque e ela se move");
    await expect.element(button("Pular")).toBeVisible();
  });

  test("skipping goes straight to the paywall with the answers so far", async () => {
    const { events } = show();
    await button("Continue").click();
    await button("Continue").click();
    await radio("Chores").click();
    await button("Continue").click();
    await button("Skip").click();

    await expect.element(page.getByText("Paywall for chores")).toBeVisible();
    expect(events).toEqual([
      { event: "onboarding_started", properties: { flow, step_count: 7 } },
      viewed("promise", "promise", 1),
      viewed("demo", "demo", 2),
      viewed("goal", "question", 3),
      answered("goal"),
      viewed("shared_with", "question", 4),
      { event: "onboarding_skipped", properties: { flow, step: "shared_with", position: 4 } },
      viewed("paywall", "paywall", 7),
    ]);
    expect(answerValuesIn(events)).toEqual([]);
  });
});
