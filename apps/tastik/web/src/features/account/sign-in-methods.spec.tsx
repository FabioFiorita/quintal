import type { SignInMethod, SocialSignInLink } from "@quintal/auth/contracts";
import { localPassword } from "@quintal/auth/client/local";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe("ways to sign in", () => {
  const { state, open } = useTestApp(320);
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
    await open(security, {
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
    expect(document.documentElement.scrollWidth).toBe(320);
    await button("Connect Google").click();
    await expect.poll(() => state.left).toHaveLength(1);
    expect(new URL(state.left[0] ?? "").hostname).toBe("accounts.google.com");
    expect(asked).toEqual([
      {
        provider: "google",
        returnTo: `${import.meta.env.BASE_URL}account?section=security`,
        returnOnFailure: `${import.meta.env.BASE_URL}account?section=security&adding=google`,
      },
    ]);
  });

  test("adds a password through the reset email, after saying what happens", async () => {
    const client = await open(security, { before: signsInWith(["google"]) });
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

  test.each([
    ["without", undefined],
    ["with", { start: () => new Promise<never>(() => undefined), cancel: () => undefined }],
  ] as const)(
    "the Mac app %s browser sign-in shows the ways the account has and offers only a password",
    async (_with, signInInBrowser) => {
      await open(security, { desktop: true, signInInBrowser, before: signsInWith(["google"]) });
      const ways = page.getByRole("region", { name: "Ways to sign in" });
      await expect.element(ways.getByText("Google")).toBeVisible();
      await expect.element(waysButton("Create a password")).toBeVisible();
      expect(ways.getByText("Apple").elements()).toHaveLength(0);
    },
  );

  test("changes the password after checking the current one", async () => {
    const client = await open(security);
    await button("Change password").click();
    const form = page.getByRole("form", { name: "Change password" });
    await form.getByLabelText("Current password").fill("not the password");
    await form.getByLabelText("New password").fill("a brand new password");
    await form.getByRole("button", { name: "Change password" }).click();
    await expect
      .element(form.getByLabelText("Current password"))
      .toHaveAccessibleDescription("That password isn't right.");
    await form.getByLabelText("Current password").fill(localPassword);
    await form.getByLabelText("New password").fill("short");
    await form.getByRole("button", { name: "Change password" }).click();
    await expect.element(form.getByRole("alert")).toHaveTextContent("At least 8 characters.");
    expect(form.getByText(/8 characters/).elements()).toHaveLength(1);
    await form.getByLabelText("New password").fill("a brand new password");
    await form.getByRole("button", { name: "Change password" }).click();
    await expect.element(form).not.toBeInTheDocument();
    expect(document.documentElement.scrollWidth).toBe(320);
    await client.signOut();
    expect(
      await client.signIn({ email: "you@example.com", password: "a brand new password" }),
    ).toMatchObject({ account: { email: "you@example.com" } });
  });
});
