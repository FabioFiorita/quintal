import { localIdToken } from "@quintal/auth/client/local";
import { sessionQueryOptions } from "@tastik/client";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe.each([1280, 320])("creating an account at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const email = () => page.getByRole("textbox", { name: "Email" });
  const password = () => page.getByLabelText("Password");
  const create = () => page.getByRole("button", { name: "Create account" });
  const confirmed = () => page.getByRole("button", { name: "I've confirmed" });

  test("creates the account and asks to confirm the email before opening the list asked for", async () => {
    const client = open("/sign-up?next=%2Flists%2Fkitchen", { signedOut: true });
    await expect.element(heading()).toHaveTextContent("Create your account");
    await expect.element(page.getByText("At least 8 characters.")).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
    await email().fill("ana@example.com");
    await password().fill("correct horse battery");
    await create().click();
    await expect.element(heading()).toHaveTextContent("Check your email");
    await expect
      .element(
        page.getByText("We sent a confirmation link to ana@example.com. Open it to continue."),
      )
      .toBeVisible();
    expect(state.router.router.state.location.pathname).toBe("/verify-email");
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
    await expect
      .element(page.getByRole("button", { name: "Show or hide your lists" }))
      .toBeVisible();
    expect(state.router.router.state.location.pathname).toBe("/lists/kitchen");
  });

  test("keeps onboarding, the paywall and the lists closed until the email is confirmed", async () => {
    const client = open("/sign-up", {
      signedOut: true,
      subscribed: false,
      onboardingLeftAt: {
        step: "save_list",
        answers: { lists_most: ["groceries"], shares_with: ["just_me"] },
      },
    });
    await email().fill("ana@example.com");
    await password().fill("correct horse battery");
    await create().click();
    await expect.element(heading()).toHaveTextContent("Check your email");
    for (const to of ["/account", "/subscribe", "/welcome", "/"] as const) {
      await state.router.router.navigate({ to });
      await expect.element(heading()).toHaveTextContent("Check your email");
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

  test("opens the app right away when the email was confirmed on another device", async () => {
    const client = open("/sign-up", { signedOut: true });
    await email().fill("ana@example.com");
    await password().fill("correct horse battery");
    await create().click();
    await expect.element(heading()).toHaveTextContent("Check your email");
    await client.openLink(client.lastEmail("ana@example.com", "verify_email")!.link);
    await state.router.router.navigate({ to: "/" });
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("never stops an account Google already confirmed, and resumes the first run on its paywall step", async () => {
    const client = open("/sign-in", {
      signedOut: true,
      subscribed: false,
      onboardingLeftAt: {
        step: "save_list",
        answers: { lists_most: ["groceries"], shares_with: ["just_me"] },
      },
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
    const client = open("/sign-up", { signedOut: true });
    await email().fill("ana@example.com");
    await password().fill("correct horse battery");
    await create().click();
    await expect.element(heading()).toHaveTextContent("Check your email");
    const first = client.lastEmail("ana@example.com", "verify_email");
    await page.getByRole("button", { name: "Resend link" }).click();
    await expect.element(page.getByRole("status")).toHaveTextContent("A new link is on its way.");
    expect(client.lastEmail("ana@example.com", "verify_email")).not.toEqual(first);
  });

  test("signs out to use a different email", async () => {
    const client = open("/sign-up", { signedOut: true });
    await email().fill("ana@exmaple.com");
    await password().fill("correct horse battery");
    await create().click();
    await expect.element(heading()).toHaveTextContent("Check your email");
    await expect
      .element(page.getByRole("button", { name: /^Your account:/ }))
      .not.toBeInTheDocument();
    await page.getByRole("button", { name: "Use a different email" }).click();
    await expect.element(heading()).toHaveTextContent("Every list in one place");
    expect(await client.session()).toBeNull();
  });

  test("refuses a short password and an email that already has an account", async () => {
    open("/sign-up", { signedOut: true });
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
    open("/sign-up", { signedOut: true });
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

  test("speaks Portuguese", async () => {
    open("/sign-up", { signedOut: true, locale: "pt-BR" });
    await expect.element(heading()).toHaveTextContent("Crie sua conta");
    await page.getByRole("textbox", { name: "E-mail" }).fill("ana@example.com");
    await page.getByLabelText("Senha").fill("curta");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Use pelo menos 8 caracteres na senha.");
    await page.getByLabelText("Senha").fill("correct horse battery");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect.element(heading()).toHaveTextContent("Confirme seu e-mail");
    await expect.element(page.getByRole("button", { name: "Já confirmei" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Reenviar link" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Usar outro e-mail" })).toBeVisible();
  });
});

describe("creating an account with Apple or Google", () => {
  const { state, open } = useTestApp(320);

  test("offers Apple and Google on a phone-width browser and opens the provider", async () => {
    open("/sign-up", { signedOut: true });
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect.poll(() => state.left).toHaveLength(1);
    expect(new URL(state.left[0] ?? "").pathname).toBe("/local-sign-in/google");
    expect(document.documentElement.scrollWidth).toBe(320);
  });

  test("the desktop app offers only email and password", async () => {
    open("/sign-up", { signedOut: true, desktop: true });
    await expect.element(page.getByRole("button", { name: "Create account" })).toBeVisible();
    expect(page.getByRole("button", { name: /Continue with/ }).elements()).toHaveLength(0);
  });
});
