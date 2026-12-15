import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { Pressable, Text } from "react-native";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import {
  WelcomeBackFlow,
  type WelcomeBackAccountMode,
  type WelcomeBackWords,
} from "./welcome-back.tsx";

const words: WelcomeBackWords = {
  title: "Welcome back",
  lead: "Your notes are still safe on this device.",
  proNote: "If you bought Pro before, it carries over automatically.",
  noteHeading: "A note from Fabio",
  noteParagraphs: [
    "I built the first version in college.",
    "I rebuilt the app from the ground up so sync stays reliable.",
  ],
  signature: "Fabio",
  continue: "See what changed",
  signIn: "I already have an account",
  whatsNewTitle: "Why an account, and what is new",
  whatsNewLead: "An account keeps your data in sync across devices.",
  highlights: [
    { icon: "sync", title: "Reliable sync", detail: "Updated across every device." },
    { icon: "smartAdd", title: "Smart add", detail: "Add items faster." },
  ],
  createAccount: "Continue to account",
  accountTitle: "Create your account",
  accountSignInTitle: "Sign in to your account",
  accountLead: "Your notes come in right after this.",
  back: "Back",
  position: (position, total) => `Step ${position} of ${total}`,
};

function FakeAccount({
  mode,
  onModeChange,
}: {
  mode: WelcomeBackAccountMode;
  onModeChange: (next: WelcomeBackAccountMode) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onModeChange(mode === "signUp" ? "signIn" : "signUp")}
    >
      <Text>{mode === "signUp" ? "Switch to sign in" : "Switch to sign up"}</Text>
    </Pressable>
  );
}

const button = (name: string) => page.getByRole("button", { name, exact: true });
const heading = () => page.getByRole("heading").first();

describe("welcoming returning users back before sign-in", () => {
  const { render } = useScreenRoot();

  test("walks through reassurance, what changed, and account creation with back navigation", async () => {
    let signedIn = 0;
    render(
      <WelcomeBackFlow
        words={words}
        summary={[
          { label: "Notes", value: "12" },
          { label: "Tags", value: "4" },
        ]}
        Account={FakeAccount}
        onSignIn={() => {
          signedIn += 1;
        }}
      />,
    );

    await expect.element(heading()).toHaveTextContent("Welcome back");
    await expect.element(page.getByText("Your notes are still safe on this device.")).toBeVisible();
    await expect.element(page.getByText("12")).toBeVisible();
    await expect.element(page.getByText(words.proNote ?? "")).toBeVisible();
    await expect.element(page.getByText("I built the first version in college.")).toBeVisible();
    await expect.element(button("Back")).not.toBeInTheDocument();

    await button("See what changed").click();
    await expect.element(heading()).toHaveTextContent("Why an account, and what is new");
    await expect.element(page.getByText("Reliable sync")).toBeVisible();
    await expect.element(page.getByText("Smart add")).toBeVisible();
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Step 2 of 3");

    await button("Continue to account").click();
    await expect.element(heading()).toHaveTextContent("Create your account");
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Step 3 of 3");

    await button("Switch to sign in").click();
    await expect.element(heading()).toHaveTextContent("Sign in to your account");

    await button("Back").click();
    await expect.element(heading()).toHaveTextContent("Why an account, and what is new");
    await button("Back").click();
    await expect.element(heading()).toHaveTextContent("Welcome back");

    await button("I already have an account").click();
    expect(signedIn).toBe(1);
  });

  test("omits the Pro notice and data counts when none are passed", async () => {
    const { proNote: _, ...withoutPro } = words;
    render(<WelcomeBackFlow words={withoutPro} Account={FakeAccount} onSignIn={() => {}} />);
    await expect.element(heading()).toHaveTextContent("Welcome back");
    await expect.element(page.getByText("If you bought Pro before")).not.toBeInTheDocument();
  });
});
