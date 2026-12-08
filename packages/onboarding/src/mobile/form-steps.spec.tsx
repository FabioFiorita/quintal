import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { setReducedMotion } from "@quintal/mobile-testing/react-native-reanimated";
import { useState } from "react";
import { Pressable, Text, TextInput } from "react-native";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { defineOnboarding, type OnboardingCopy, type OnboardingEvent } from "../contracts/index.ts";
import { OnboardingFlow, type FormProps, type SceneProps } from "./index.ts";

const flow = defineOnboarding({
  id: "pill_first_run",
  steps: [
    { kind: "promise", id: "promise" },
    { kind: "form", id: "name" },
    { kind: "form", id: "times" },
    { kind: "form", id: "count", optional: true },
    { kind: "demo", id: "take" },
    { kind: "question", id: "worries", choice: "many", options: ["forgetting", "running_out"] },
    { kind: "account", id: "save" },
    { kind: "paywall", id: "paywall" },
  ],
});
type Flow = typeof flow;

const copy: OnboardingCopy<Flow> = {
  start: "Get started",
  signIn: { prompt: "Have an account?", link: "Sign in" },
  continue: "Continue",
  back: "Back",
  position: (position, count) => `Step ${position} of ${count}`,
  problem: () => "Pick one to go on.",
  steps: {
    promise: { title: "Never miss a pill" },
    name: { title: "Which pill?" },
    times: { title: "When?" },
    count: { title: "How many are left?", skip: "Skip for now" },
    take: { title: "Take it" },
    worries: {
      title: "What gets in the way?",
      options: { forgetting: "I forget", running_out: "I run out" },
      replies: { forgetting: "A reminder on time" },
    },
    save: { title: "Save it" },
  },
};

interface Pill {
  name: string;
  whenNeeded: boolean;
  count: string;
}

const button = (name: string) => page.getByRole("button", { name, exact: true });
const heading = () => page.getByRole("heading");

function Harness({ events, cleared }: { events: OnboardingEvent[]; cleared: string[] }) {
  const [pill, setPill] = useState<Pill>({ name: "", whenNeeded: false, count: "" });

  function Form({ step, checked }: FormProps<Flow>) {
    if (step === "name") {
      return (
        <>
          <TextInput
            accessibilityLabel="Name"
            value={pill.name}
            onChangeText={(name) => setPill({ ...pill, name })}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Only when needed"
            onPress={() => setPill({ ...pill, whenNeeded: true })}
          />
          {checked && pill.name === "" ? <Text>Type the name</Text> : null}
        </>
      );
    }
    if (step === "count") {
      return (
        <TextInput
          accessibilityLabel="Left"
          value={pill.count}
          onChangeText={(count) => setPill({ ...pill, count })}
        />
      );
    }
    return <Text>{`Times for ${pill.name}`}</Text>;
  }

  function scene({ step }: SceneProps<Flow>) {
    return step === "worries" ? null : (
      <Text>{`Picture of ${step} for ${pill.name || "nothing yet"}`}</Text>
    );
  }

  return (
    <OnboardingFlow
      flow={flow}
      copy={copy}
      Demo={() => <Text>{`Take ${pill.name}`}</Text>}
      Form={Form}
      stepDone={(step) => step !== "name" || pill.name !== ""}
      clearForm={(step) => {
        cleared.push(step);
        setPill({ ...pill, count: "" });
      }}
      leftOut={pill.whenNeeded ? ["times"] : []}
      scene={scene}
      Account={() => null}
      Paywall={() => null}
      saved={null}
      onSave={() => {}}
      accountReady={false}
      onSignIn={() => {}}
      onEvent={(event) => events.push(event)}
      onComplete={() => {}}
    />
  );
}

describe("form steps on the phone", () => {
  const { render } = useScreenRoot();

  afterEach(() => setReducedMotion(false));

  test("holds on a form until the product's fields are done, steps over what it leaves out, and skips an optional step after clearing it", async () => {
    const events: OnboardingEvent[] = [];
    const cleared: string[] = [];
    render(<Harness events={events} cleared={cleared} />);
    await button("Get started").click();

    await expect.element(heading()).toHaveTextContent("Which pill?");
    await expect.element(page.getByText("Picture of name for nothing yet")).toBeVisible();
    await button("Continue").click();
    await expect.element(heading()).toHaveTextContent("Which pill?");
    await expect.element(page.getByText("Type the name")).toBeVisible();
    await page.getByRole("textbox", { name: "Name" }).fill("Losartan");
    await expect.element(page.getByText("Type the name")).not.toBeInTheDocument();
    await expect.element(page.getByText("Picture of name for Losartan")).toBeVisible();
    await button("Only when needed").click();
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Step 2 of 6");
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("How many are left?");
    await page.getByRole("textbox", { name: "Left" }).fill("abc");
    await page.getByRole("link", { name: "Skip for now" }).click();
    expect(cleared).toEqual(["count"]);

    await expect.element(heading()).toHaveTextContent("Take it");
    await expect.element(page.getByText("Take Losartan")).toBeVisible();
    await button("Back").click();
    await expect.element(heading()).toHaveTextContent("How many are left?");
    await expect.element(page.getByRole("textbox", { name: "Left" })).toHaveValue("");
    await button("Back").click();
    await expect.element(heading()).toHaveTextContent("Which pill?");

    expect(
      events.map(
        ({ event, properties }) => `${event} ${"step" in properties ? properties.step : ""}`,
      ),
    ).toEqual([
      "onboarding_started ",
      "onboarding_step_viewed promise",
      "onboarding_step_viewed name",
      "onboarding_step_viewed count",
      "onboarding_step_viewed take",
      "onboarding_step_viewed count",
      "onboarding_step_viewed name",
    ]);
  });

  test("shows the line for a picked option under it, and only for that option", async () => {
    render(<Harness events={[]} cleared={[]} />);
    await button("Get started").click();
    await page.getByRole("textbox", { name: "Name" }).fill("Losartan");
    await button("Continue").click();
    await button("Continue").click();
    await page.getByRole("link", { name: "Skip for now" }).click();
    await button("Continue").click();

    await expect.element(heading()).toHaveTextContent("What gets in the way?");
    await expect.element(page.getByText(/^Picture of/)).not.toBeInTheDocument();
    await expect.element(page.getByText("A reminder on time")).not.toBeInTheDocument();
    await page.getByRole("checkbox", { name: "I forget" }).click();
    await expect.element(page.getByText("A reminder on time")).toBeVisible();
    await page.getByRole("checkbox", { name: "I run out" }).click();
    await expect.element(page.getByRole("checkbox", { name: "I run out" })).toBeChecked();
    await page.getByRole("checkbox", { name: "I forget" }).click();
    await expect.element(page.getByText("A reminder on time")).not.toBeInTheDocument();
  });

  test("brings a product's picture, title and fields in one after another, and all at once for people who asked for reduced motion", async () => {
    render(<Harness events={[]} cleared={[]} />);
    await button("Get started").click();
    await expect.element(heading()).toHaveTextContent("Which pill?");
    const entering = () =>
      [...document.querySelectorAll("[data-entering]")].map((part) =>
        part.getAttribute("data-entering"),
      );
    expect(entering()).toEqual([
      "FadeInDown, delay 0, duration 420",
      "FadeInDown, delay 80, duration 420",
      "FadeInDown, delay 160, duration 420",
    ]);

    setReducedMotion(true);
    await button("Back").click();
    await button("Get started").click();
    await expect.element(heading()).toHaveTextContent("Which pill?");
    expect(entering()).toEqual([]);
  });
});
