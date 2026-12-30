import { sandboxPassword } from "@quintal/api/sandbox/address";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { createLocalNativeSignIn } from "../native-sign-in/local.ts";
import { useAccountTestScreen } from "./testing/screen.tsx";

const google = { subject: "100000000000000000001", email: "local.person@gmail.com" };
const apple = {
  subject: "001234.local-apple",
  email: "local@privaterelay.appleid.com",
  privateEmail: true,
};

describe("ways to sign in on the phone", () => {
  const { showSettings } = useAccountTestScreen();
  const showAccount = (options: Parameters<typeof showSettings>[1] = {}) =>
    showSettings("security", options);

  const button = (name: string) => page.getByRole("button", { name, exact: true });

  test("shows a card for Apple and for Google, and connects Google from the phone's sheet", async () => {
    const { client } = await showAccount();
    await expect.element(page.getByText("Ways to sign in")).toBeVisible();
    await expect.element(button("Connect Apple")).toBeVisible();
    await expect.element(button("Create a password")).not.toBeInTheDocument();
    await expect.element(button("Change password")).toBeVisible();
    expect(page.getByText("Connected").elements()).toEqual([]);
    await button("Connect Google").click();
    await expect.element(button("Connect Google")).not.toBeInTheDocument();
    await expect.element(page.getByText("Connected")).toBeVisible();
    await expect.element(page.getByText("Google")).toBeVisible();
    expect(await client.signInMethods()).toEqual(["google", "password"]);
    expect((await client.session())?.account.email).toBe("you@example.com");
  });

  test("offers only the sheets this phone has", async () => {
    const android = createLocalNativeSignIn({ providers: ["google"] });
    await showAccount({ nativeSignIn: android.nativeSignIn });
    await expect.element(button("Connect Google")).toBeVisible();
    expect(page.getByText("Apple").elements()).toEqual([]);
  });

  test("shows Apple as connected on a phone without Apple's sheet", async () => {
    const android = createLocalNativeSignIn({ providers: ["google"] });
    await showAccount({
      nativeSignIn: android.nativeSignIn,
      before: async (local, { idToken }) => {
        await local.signOut();
        await local.signInWithIdToken({
          provider: "apple",
          idToken: await idToken("apple", apple),
        });
      },
    });
    await expect.element(page.getByText("Apple")).toBeVisible();
    await expect.element(page.getByText("Connected")).toBeVisible();
  });

  test("says to keep the current sign-in method when the Google account already has its own account", async () => {
    const { client } = await showAccount({
      before: async (local, { idToken }) => {
        await local.signOut();
        await local.signInWithIdToken({
          provider: "google",
          idToken: await idToken("google", google),
        });
        await local.signOut();
        await local.signIn({ email: "you@example.com", password: sandboxPassword });
      },
    });
    await button("Connect Google").click();
    await expect
      .element(
        page.getByText(
          "This Google account is linked to another Example account. Keep using your current sign-in method here.",
        ),
      )
      .toBeVisible();
    expect(await client.signInMethods()).toEqual(["password"]);
  });

  test("creates a password through the reset email, after saying what happens", async () => {
    const { account } = await showAccount({
      before: async (local, { idToken }) => {
        await local.signOut();
        await local.signInWithIdToken({
          provider: "google",
          idToken: await idToken("google", google),
        });
      },
    });
    await button("Create a password").click();
    const asked = page.getByRole("alertdialog", { name: "Create a password?" });
    await expect
      .element(
        asked.getByText(
          `We'll email a link to ${google.email}. After you choose the password, sign in again on each of your devices.`,
        ),
      )
      .toBeVisible();
    await asked.getByRole("button", { name: "Send the link" }).click();
    await expect.element(page.getByText(`We sent the link to ${google.email}.`)).toBeVisible();
    expect(await account.lastEmail(google.email, "reset_password")).not.toBeNull();
  });

  test("creates a password for a Hide My Email account without printing Apple's address", async () => {
    const { account } = await showAccount({
      before: async (local, { idToken }) => {
        await local.signOut();
        await local.signInWithIdToken({
          provider: "apple",
          idToken: await idToken("apple", apple),
        });
      },
    });
    await button("Create a password").click();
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
    expect(await account.lastEmail(apple.email, "reset_password")).not.toBeNull();
  });
});
