import { TastikApiError } from "@tastik/client";
import { sandboxPassword } from "@quintal/api/sandbox/address";
import type { SocialSignInLink } from "@quintal/auth/contracts";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe("signing in", () => {
  const { state, open } = useTestApp(1280);
  const heading = () => page.getByRole("heading", { level: 1 });
  const email = () => page.getByRole("textbox", { name: "Email" });
  const password = () => page.getByLabelText("Password");
  const signIn = () => page.getByRole("button", { name: "Sign in", exact: true });

  async function signInAs(address: string, secret: string) {
    await email().fill(address);
    await password().fill(secret);
    await signIn().click();
  }

  test("signs in with email and password, then opens the list that was asked for", async () => {
    const client = await open("/lists/kitchen", { signedOut: true });
    await expect.element(heading()).toHaveTextContent("Sign in");
    await signInAs("you@example.com", sandboxPassword);
    await expect
      .element(page.getByRole("button", { name: "Show or hide your lists" }))
      .toBeVisible();
    expect((await client.session())?.account.email).toBe("you@example.com");
    expect(state.router.router.state.location.pathname).toBe("/lists/kitchen");
  });

  test("a refused password is recorded with the way in and our code, and nothing that was typed", async () => {
    await open("/sign-in", { signedOut: true });
    await signInAs("you@example.com", "not the password");
    await expect.element(page.getByRole("alert")).toBeVisible();
    expect(state.analytics.read().filter(({ event }) => event === "sign_in_failed")).toEqual([
      { event: "sign_in_failed", properties: { method: "email", code: "wrong_email_or_password" } },
    ]);
  });

  test("only signs in, so new accounts start in the first run, and leads to resetting the password", async () => {
    await open("/sign-in?next=%2Flists%2Fkitchen", { signedOut: true });
    await expect.element(signIn()).toBeVisible();
    expect(page.getByText(/create an account/i).elements()).toHaveLength(0);
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect.element(heading()).toHaveTextContent("Reset your password");
  });

  test("goes back to sign-in, saying why, when the session ends", async () => {
    await open("/", {
      before: (client) =>
        client.failNext("listLists", new TastikApiError(401, { error: "not_signed_in" })),
    });
    await expect.element(heading()).toHaveTextContent("Sign in");
    await expect
      .element(page.getByText("You were signed out. Sign in again to see your lists."))
      .toBeVisible();
  });

  test("goes back to sign-in, hiding the lists, when the session ends somewhere else", async () => {
    const client = await open("/", {
      before: (client) =>
        void client.createList({ id: crypto.randomUUID(), name: "Pharmacy", kind: "simple" }),
    });
    await expect.element(page.getByText("Pharmacy").first()).toBeVisible();
    await client.signOut();
    await state.router.router.options.context.queryClient.refetchQueries({
      queryKey: ["tastik", "session"],
    });
    await expect.element(heading()).toHaveTextContent("Sign in");
    await expect
      .element(page.getByText("You were signed out. Sign in again to see your lists."))
      .toBeVisible();
    expect(page.getByText("Pharmacy").elements()).toEqual([]);
  });
});

describe("signing in with Apple and Google", () => {
  const { state, open } = useTestApp(1280);

  function recordLinks(client: { socialSignInLink: (input: SocialSignInLink) => Promise<string> }) {
    const asked: SocialSignInLink[] = [];
    const link = client.socialSignInLink.bind(client);
    client.socialSignInLink = async (input) => {
      asked.push(input);
      return link(input);
    };
    return asked;
  }

  test("Continue with Apple opens the provider and comes back to the list that was asked for", async () => {
    let asked: SocialSignInLink[] = [];
    await open("/lists/kitchen", {
      signedOut: true,
      before: (client) => (asked = recordLinks(client)),
    });
    await page.getByRole("button", { name: "Continue with Apple" }).click();
    await expect.poll(() => state.left).toHaveLength(1);
    expect(state.left[0]).toContain("appleid.apple.com");
    expect(asked).toEqual([
      {
        provider: "apple",
        returnTo: `${import.meta.env.BASE_URL}lists/kitchen`,
        returnOnFailure: `${import.meta.env.BASE_URL}sign-in?next=%2Flists%2Fkitchen`,
      },
    ]);
  });
});
