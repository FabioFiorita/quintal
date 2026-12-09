import { localIdToken } from "@quintal/auth/client/local";
import { sessionQueryOptions } from "@tastik/client";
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

describe.each([1280, 320])("confirming a new account's email at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const confirmed = () => page.getByRole("button", { name: "I've confirmed" });

  async function createAccount(email = "ana@example.com") {
    await expect.element(heading()).toHaveTextContent("Save your list");
    await page.getByRole("textbox", { name: "Email" }).fill(email);
    await page.getByLabelText("Password").fill("correct horse battery");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect.element(heading()).toHaveTextContent("Check your email");
  }

  function signedUpElsewhere(path: string, { subscribed = false } = {}) {
    return open(path, {
      signedOut: true,
      subscribed,
      before: (client) =>
        void client.signUp({ email: "ana@example.com", password: "correct horse battery" }),
    });
  }

  test("an account made in the first run confirms its email there, as a step of the bar, then goes on to the paywall", async () => {
    const client = open("/", { signedOut: true, subscribed: false, onboardingLeftAt: atAccount });
    await createAccount();
    await expect
      .element(
        page.getByText("We sent a confirmation link to ana@example.com. Open it to continue."),
      )
      .toBeVisible();
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Step 10 of 11");
    expect(state.router.router.state.location.pathname).toBe("/welcome");
    expect(document.documentElement.scrollWidth).toBe(width);
    expect(await client.session()).toEqual({
      account: {
        id: "local-2",
        email: "ana@example.com",
        name: "",
        emailVerified: false,
        twoFactorEnabled: false,
      },
    });
    await client.openLink(client.lastEmail("ana@example.com", "verify_email")!.link);
    await confirmed().click();
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
  });

  test("an account whose browser never reached the first run's account step confirms on its own page, with no step bar, then goes on to the paywall", async () => {
    const client = signedUpElsewhere("/");
    await expect.element(heading()).toHaveTextContent("Check your email");
    expect(state.router.router.state.location.pathname).toBe("/verify-email");
    expect(page.getByRole("progressbar").elements()).toEqual([]);
    await expect.element(page.getByRole("button", { name: "Use a different email" })).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
    await state.router.router.navigate({ to: "/welcome" });
    await expect.element(heading()).toHaveTextContent("Check your email");
    expect(state.router.router.state.location.pathname).toBe("/verify-email");
    await client.openLink(client.lastEmail("ana@example.com", "verify_email")!.link);
    await confirmed().click();
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
  });

  test("keeps the paywall, the account and the lists closed until the email is confirmed, inside the first run", async () => {
    const client = open("/", { signedOut: true, subscribed: false, onboardingLeftAt: atAccount });
    await createAccount();
    for (const to of ["/account", "/subscribe", "/welcome", "/verify-email", "/"] as const) {
      await state.router.router.navigate({ to });
      await expect.element(heading()).toHaveTextContent("Check your email");
      expect(state.router.router.state.location.pathname).toBe("/welcome");
    }
    await confirmed().click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("Not confirmed yet. Check your spam folder or resend the link.");
    await expect.element(heading()).toHaveTextContent("Check your email");
    await client.openLink(client.lastEmail("ana@example.com", "verify_email")!.link);
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
  });

  test("opens the list asked for once the email is confirmed on its own page", async () => {
    const client = signedUpElsewhere("/lists/kitchen", { subscribed: true });
    await expect.element(heading()).toHaveTextContent("Check your email");
    expect(state.router.router.state.location.pathname).toBe("/verify-email");
    await client.openLink(client.lastEmail("ana@example.com", "verify_email")!.link);
    await confirmed().click();
    await expect
      .element(page.getByRole("button", { name: "Show or hide your lists" }))
      .toBeVisible();
    expect(state.router.router.state.location.pathname).toBe("/lists/kitchen");
  });

  test("goes on right away when the email was confirmed on another device", async () => {
    const client = open("/", { signedOut: true, subscribed: false, onboardingLeftAt: atAccount });
    await createAccount();
    await client.openLink(client.lastEmail("ana@example.com", "verify_email")!.link);
    await state.router.router.navigate({ to: "/" });
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
  });

  test("never stops an account Google already confirmed, and resumes the first run on its paywall step", async () => {
    const client = open("/sign-in", {
      signedOut: true,
      subscribed: false,
      onboardingLeftAt: atAccount,
    });
    await expect.element(heading()).toHaveTextContent("Sign in");
    await client.signInWithIdToken({
      provider: "google",
      idToken: localIdToken("google", { subject: "g-1", email: "gia@example.com" }),
    });
    await state.router.router.options.context.queryClient.refetchQueries({
      queryKey: sessionQueryOptions(client).queryKey,
    });
    await state.router.router.navigate({ to: "/" });
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
    expect(state.router.router.state.location.pathname).toBe("/welcome");
    expect(await state.onboarding.saved()).toMatchObject({ step: "paywall" });
  });

  test("sends the confirmation link again", async () => {
    const client = open("/", { signedOut: true, subscribed: false, onboardingLeftAt: atAccount });
    await createAccount();
    const first = client.lastEmail("ana@example.com", "verify_email");
    await page.getByRole("button", { name: "Resend link" }).click();
    await expect.element(page.getByRole("status")).toHaveTextContent("A new link is on its way.");
    expect(client.lastEmail("ana@example.com", "verify_email")).not.toEqual(first);
  });

  test("shows no account menu, and Use a different email is a button", async () => {
    open("/", { signedOut: true, subscribed: false, onboardingLeftAt: atAccount });
    await createAccount();
    await expect
      .element(page.getByRole("button", { name: /^Your account:/ }))
      .not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Use a different email" })).toBeVisible();
    expect(page.getByRole("link", { name: "Use a different email" }).elements()).toEqual([]);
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
    await page.getByLabelText("Senha").fill("correct horse battery");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect.element(heading()).toHaveTextContent("Confirme seu e-mail");
    await expect
      .element(page.getByRole("progressbar"))
      .toHaveAttribute("aria-valuetext", "Etapa 10 de 11");
    await expect.element(page.getByRole("button", { name: "Já confirmei" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Reenviar link" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Usar outro e-mail" })).toBeVisible();
  });
});
