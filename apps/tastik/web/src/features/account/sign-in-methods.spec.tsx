import type { SignInMethod, SocialSignInLink } from "@quintal/auth/contracts";
import { localPassword } from "@quintal/auth/client/local";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe.each([1280, 320])("ways to sign in at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const waysButton = (name: string) =>
    page
      .getByRole("region", { name: /^(Ways to sign in|Formas de entrar)$/ })
      .getByRole("button", { name, exact: true });
  const security = "/account?section=security";

  function signsInWith(methods: SignInMethod[]) {
    return (client: { signInMethods: () => Promise<SignInMethod[]> }) => {
      client.signInMethods = async () => methods;
    };
  }

  test("shows how the account signs in and opens Google to add it", async () => {
    const asked: SocialSignInLink[] = [];
    open(security, {
      before: (client) => {
        const link = client.addSignInMethodLink.bind(client);
        client.addSignInMethodLink = async (input) => {
          asked.push(input);
          return link(input);
        };
      },
    });
    await expect
      .element(page.getByRole("tab", { name: "Security" }))
      .toHaveAttribute("aria-selected", "true");
    const ways = page.getByRole("region", { name: "Ways to sign in" });
    await expect.element(ways.getByText("Password")).toBeVisible();
    await expect
      .element(ways.getByRole("button", { name: "Change password" }))
      .toHaveTextContent("Change password");
    await expect.element(button("Connect Apple")).toHaveTextContent("Connect");
    expect(document.documentElement.scrollWidth).toBe(width);
    await button("Connect Google").click();
    await expect.poll(() => state.left).toHaveLength(1);
    expect(new URL(state.left[0] ?? "").pathname).toBe("/local-sign-in/google");
    expect(asked).toEqual([
      {
        provider: "google",
        returnTo: `${import.meta.env.BASE_URL}account?section=security`,
        returnOnFailure: `${import.meta.env.BASE_URL}account?section=security&adding=google`,
      },
    ]);
  });

  test("says how to get out when the Google account already has its own account", async () => {
    open(`${security}&adding=google&error=account_already_linked_to_different_user`);
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "This Google account already has its own Tastik account. To use it here, sign in with Google, delete that account, then come back and add it.",
      );
  });

  test.each(["access_denied", "user_cancelled_authorize"])(
    "says nothing when the person cancels on the provider's page (%s)",
    async (error) => {
      open(`${security}&adding=google&error=${error}`);
      await expect.element(button("Connect Google")).toBeVisible();
      expect(page.getByRole("alert").elements()).toHaveLength(0);
    },
  );

  test("asks to try again when adding comes back with another failure", async () => {
    open(`${security}&adding=apple&error=invalid_code`);
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That took too long. Sign in again.");
  });

  test("adds a password through the reset email, after saying what happens", async () => {
    const client = open(security, { before: signsInWith(["google"]) });
    await waysButton("Create a password").click();
    const asked = page.getByRole("alertdialog", { name: "Create a password?" });
    await expect
      .element(
        asked.getByText(
          "We'll email a link to you@example.com. After you choose the password, sign in again on each of your devices.",
        ),
      )
      .toBeVisible();
    await asked.getByRole("button", { name: "Send the link" }).click();
    await expect.element(page.getByText("We sent the link to you@example.com.")).toBeVisible();
    expect(waysButton("Create a password").elements()).toHaveLength(0);
    expect(await client.session()).not.toBeNull();
  });

  test("adds a password to a Hide My Email account without printing Apple's address", async () => {
    open(security, {
      account: "hidden@privaterelay.appleid.com",
      before: signsInWith(["apple"]),
    });
    await waysButton("Create a password").click();
    const asked = page.getByRole("alertdialog", { name: "Create a password?" });
    await expect
      .element(
        asked.getByText(
          "We'll email a link to the address you use with Apple. After you choose the password, sign in again on each of your devices.",
        ),
      )
      .toBeVisible();
    await asked.getByRole("button", { name: "Send the link" }).click();
    await expect
      .element(page.getByText("We sent the link to the address you use with Apple."))
      .toBeVisible();
  });

  test.each([
    ["without", undefined],
    ["with", { start: () => new Promise<never>(() => undefined), cancel: () => undefined }],
  ] as const)(
    "the Mac app %s browser sign-in shows the ways the account has and offers only a password",
    async (_with, signInInBrowser) => {
      open(security, { desktop: true, signInInBrowser, before: signsInWith(["google"]) });
      const ways = page.getByRole("region", { name: "Ways to sign in" });
      await expect.element(ways.getByText("Google")).toBeVisible();
      await expect.element(waysButton("Create a password")).toBeVisible();
      expect(ways.getByText("Apple").elements()).toHaveLength(0);
    },
  );

  test("changes the password after checking the current one", async () => {
    const client = open(security);
    await button("Change password").click();
    const form = page.getByRole("form", { name: "Change password" });
    await form.getByLabelText("Current password").fill("not the password");
    await form.getByLabelText("New password").fill("a brand new password");
    await form.getByRole("button", { name: "Change password" }).click();
    await expect.element(form.getByText("That password isn't right.")).toBeVisible();
    await form.getByLabelText("Current password").fill(localPassword);
    await form.getByLabelText("New password").fill("short");
    await form.getByRole("button", { name: "Change password" }).click();
    await expect.element(form.getByRole("alert")).toHaveTextContent("At least 8 characters.");
    expect(form.getByText(/8 characters/).elements()).toHaveLength(1);
    await form.getByLabelText("New password").fill("a brand new password");
    await form.getByRole("button", { name: "Change password" }).click();
    await expect.element(button("Change password")).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
    await client.signOut();
    expect(
      await client.signIn({ email: "you@example.com", password: "a brand new password" }),
    ).toMatchObject({ account: { email: "you@example.com" } });
  });

  test("speaks Brazilian Portuguese", async () => {
    open(security, { locale: "pt-BR", before: signsInWith(["apple"]) });
    await expect
      .element(page.getByRole("region", { name: "Formas de entrar" }).getByText("Conectado"))
      .toBeVisible();
    await expect.element(button("Conectar Google")).toBeVisible();
    await waysButton("Criar uma senha").click();
    await expect.element(page.getByRole("alertdialog", { name: "Criar uma senha?" })).toBeVisible();
  });
});
