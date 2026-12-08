import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { localIdToken, localPassword } from "../client/adapters/local.ts";
import { createLocalNativeSignIn } from "../native-sign-in/local.ts";
import { AppleSignInUnfinished } from "../native-sign-in/native-sign-in.ts";
import { useAccountTestScreen } from "./testing/screen.tsx";

const google = { subject: "100000000000000000001", email: "local.person@gmail.com" };
const apple = {
  subject: "001234.local-apple",
  email: "local@privaterelay.appleid.com",
  privateEmail: true,
};

describe("ways to sign in on the phone", () => {
  const { showAccount } = useAccountTestScreen();

  const button = (name: string) => page.getByRole("button", { name, exact: true });

  test("shows what the account has and adds Google from the phone's sheet", async () => {
    const { client } = await showAccount();
    await expect.element(page.getByText("Ways to sign in")).toBeVisible();
    await expect.element(button("Add Apple")).toBeVisible();
    await expect.element(button("Add a password")).not.toBeInTheDocument();
    await button("Add Google").click();
    await expect.element(button("Add Google")).not.toBeInTheDocument();
    expect(await client.signInMethods()).toEqual(["google", "password"]);
    expect((await client.session())?.account.email).toBe("you@example.com");
  });

  test("says to check the Apple Account when adding Apple doesn't finish, in Portuguese", async () => {
    const { client } = await showAccount({
      locale: "pt-BR",
      nativeSignIn: {
        providers: ["apple"],
        credential: async () => {
          throw new AppleSignInUnfinished();
        },
      },
    });
    await button("Adicionar Apple").click();
    await expect
      .element(
        page.getByText(
          "A entrada com a Apple não terminou. Confira se este aparelho tem uma Conta Apple em Ajustes e tente de novo.",
        ),
      )
      .toBeVisible();
    expect(await client.signInMethods()).toEqual(["password"]);
  });

  test("offers only the sheets this phone has", async () => {
    const android = createLocalNativeSignIn({ providers: ["google"] });
    await showAccount({ nativeSignIn: android.nativeSignIn });
    await expect.element(button("Add Google")).toBeVisible();
    await expect.element(button("Add Apple")).not.toBeInTheDocument();
  });

  test("says how to get out when the Google account already has its own account", async () => {
    const { client } = await showAccount({
      before: async (local) => {
        await local.signOut();
        await local.signInWithIdToken({
          provider: "google",
          idToken: localIdToken("google", google),
        });
        await local.signOut();
        await local.signIn({ email: "you@example.com", password: localPassword });
      },
    });
    await button("Add Google").click();
    await expect
      .element(
        page.getByText(
          "This Google account already has its own Example account. To use it here, sign in with Google, delete that account in Account, then come back and add it.",
        ),
      )
      .toBeVisible();
    expect(await client.signInMethods()).toEqual(["password"]);
  });

  test("adds a password through the reset email, after saying what happens", async () => {
    const { account } = await showAccount({
      before: async (local) => {
        await local.signOut();
        await local.signInWithIdToken({
          provider: "google",
          idToken: localIdToken("google", google),
        });
      },
    });
    await button("Add a password").click();
    const asked = page.getByRole("alertdialog", { name: "Add a password?" });
    await expect
      .element(
        asked.getByText(
          `We'll email a link to ${google.email}. After you choose the password, sign in again on each of your devices.`,
        ),
      )
      .toBeVisible();
    await asked.getByRole("button", { name: "Send the link" }).click();
    await expect.element(page.getByText(`We sent the link to ${google.email}.`)).toBeVisible();
    expect(account.lastEmail(google.email, "reset_password")).toBeDefined();
  });

  test("adds a password to a Hide My Email account without printing Apple's address", async () => {
    const { account } = await showAccount({
      before: async (local) => {
        await local.signOut();
        await local.signInWithIdToken({ provider: "apple", idToken: localIdToken("apple", apple) });
      },
    });
    await button("Add a password").click();
    const asked = page.getByRole("alertdialog", { name: "Add a password?" });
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
    expect(account.lastEmail(apple.email, "reset_password")).toBeDefined();
  });

  test("words it in Brazilian Portuguese", async () => {
    await showAccount({ locale: "pt-BR" });
    await expect.element(page.getByText("Formas de entrar")).toBeVisible();
    await expect.element(button("Adicionar Google")).toBeVisible();
  });
});
