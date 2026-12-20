import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const atAccount = {
  step: "save_list",
  answers: {
    lists_most: ["groceries"],
    shares_with: ["just_me"],
    gets_in_way: [],
    found_us: ["google"],
  },
} as const;

describe.each([1280, 320])("creating an account at the account step at %i pixels", (width) => {
  const { open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const email = () => page.getByRole("textbox", { name: "Email" });
  const password = () => page.getByLabelText("Password");
  const create = () => page.getByRole("button", { name: "Create account" });

  test("asks for at least 8 characters and fits the screen", async () => {
    open("/", { signedOut: true, subscribed: false, onboardingLeftAt: atAccount });
    await expect.element(heading()).toHaveTextContent("Save your list");
    await expect.element(page.getByText("At least 8 characters.")).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("refuses a short password and an email that already has an account", async () => {
    open("/", { signedOut: true, subscribed: false, onboardingLeftAt: atAccount });
    await email().fill("ana@example.com");
    await password().fill("short");
    await create().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Use at least 8 characters for the password.");
    await email().fill("you@example.com");
    await password().fill("correct horse battery");
    await create().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("There's already an account with that email. Sign in instead.");
  });

  test("marks the email when it already has an account", async () => {
    open("/", { signedOut: true, subscribed: false, onboardingLeftAt: atAccount });
    await email().fill("you@example.com");
    await password().fill("correct horse battery");
    await create().click();
    const problem = page.getByRole("alert");
    await expect
      .element(problem)
      .toHaveTextContent("There's already an account with that email. Sign in instead.");
    await expect.element(email()).toHaveAttribute("aria-invalid", "true");
    expect(
      problem.element().compareDocumentPosition(password().element()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("I already have an account turns the heading into signing in", async () => {
    open("/", { signedOut: true, subscribed: false, onboardingLeftAt: atAccount });
    await page.getByRole("button", { name: "I already have an account" }).click();
    await expect.element(heading()).toHaveTextContent("Sign in to see your lists");
    await expect
      .element(page.getByText("They're on your iPhone, iPad, Mac and the web."))
      .toBeVisible();
    expect(page.getByText(/create your account/i).elements()).toEqual([]);
  });

  test("a refused email doesn't follow the person to the other form and back", async () => {
    open("/", { signedOut: true, subscribed: false, onboardingLeftAt: atAccount });
    await email().fill("you@example.com");
    await password().fill("correct horse battery");
    await create().click();
    await expect.element(page.getByRole("alert")).toBeVisible();
    await page.getByRole("button", { name: "I already have an account" }).click();
    await page.getByRole("button", { name: "Create an account" }).click();
    await expect.element(create()).toBeVisible();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    await expect.element(email()).not.toHaveAttribute("aria-invalid");
  });

  test("speaks Portuguese", async () => {
    open("/", {
      signedOut: true,
      subscribed: false,
      onboardingLeftAt: atAccount,
      locale: "pt-BR",
    });
    await expect.element(heading()).toHaveTextContent("Salve sua lista");
    await page.getByRole("textbox", { name: "E-mail" }).fill("ana@example.com");
    await page.getByLabelText("Senha").fill("curta");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Use pelo menos 8 caracteres na senha.");
  });
});

describe("creating an account with Apple or Google at the account step", () => {
  const { state, open } = useTestApp(320);

  test("offers Apple and Google on a phone-width browser and opens the provider", async () => {
    open("/", { signedOut: true, subscribed: false, onboardingLeftAt: atAccount });
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect.poll(() => state.left).toHaveLength(1);
    expect(new URL(state.left[0] ?? "").pathname).toBe("/local-sign-in/google");
    expect(document.documentElement.scrollWidth).toBe(320);
  });

  test("the desktop app offers only email and password", async () => {
    open("/", { signedOut: true, subscribed: false, onboardingLeftAt: atAccount, desktop: true });
    await expect.element(page.getByRole("button", { name: "Create account" })).toBeVisible();
    expect(page.getByRole("button", { name: /Continue with/ }).elements()).toHaveLength(0);
  });
});
