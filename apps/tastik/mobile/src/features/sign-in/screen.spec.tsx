import { localAuthenticatorCode, localPassword } from "@quintal/auth/client/local";
import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import ForgotPasswordRoute from "../../app/forgot-password.tsx";
import SignInRoute from "../../app/sign-in.tsx";
import TwoStepCodeRoute from "../../app/two-step-code.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const signedInEvents = (entries: readonly { event: string }[]) =>
  entries.map(({ event }) => event).filter((event) => event !== "import_checked");

async function turnOnTwoStep(client: {
  setUpTwoFactor: (input: { password: string }) => Promise<unknown>;
  confirmTwoFactor: (input: { code: string }) => Promise<unknown>;
}) {
  await client.setUpTwoFactor({ password: localPassword });
  await client.confirmTwoFactor({ code: localAuthenticatorCode });
}

describe("Tastik's sign-in route", () => {
  const { show } = useTestScreen();

  test("speaks Tastik's words and records the sign-in", async () => {
    const { client, analytics } = await show(<SignInRoute />, { signedOut: true });
    await expect.element(page.getByText("New to Tastik? Create an account")).toBeVisible();
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill("not the password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That email and password don't match.");
    await page.getByLabelText("Password").fill(localPassword);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect.poll(() => signedInEvents(analytics.read())).toEqual(["signed_in"]);
    expect((await client.session())?.account.email).toBe("you@example.com");
  });

  test("speaks Tastik's words in Portuguese", async () => {
    await show(<SignInRoute />, { signedOut: true, locale: "pt-BR" });
    await page.getByRole("textbox", { name: "E-mail" }).fill("you@example.com");
    await page.getByLabelText("Senha").fill("not the password");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Esse e-mail e essa senha não combinam.");
  });

  test("opens Forgot password with the email already typed", async () => {
    await show(<SignInRoute />, { signedOut: true });
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByRole("link", { name: "Forgot password?" }).click();
    expect(routerNavigations()).toEqual([
      { pathname: "/forgot-password", params: { email: "you@example.com" } },
    ]);
    setRouterHistory({ params: { email: "you@example.com" } });
    await show(<ForgotPasswordRoute />, { signedOut: true });
    await expect
      .element(page.getByRole("textbox", { name: "Email" }))
      .toHaveValue("you@example.com");
    expect(page.getByText("Back to sign in").query()).toBeNull();
  });

  test("asks for the two-step code on its own screen, then records the sign-in", async () => {
    await show(<SignInRoute />, {
      before: async (client) => {
        await turnOnTwoStep(client);
        await client.signOut();
      },
    });
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill(localPassword);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect.poll(() => routerNavigations()).toEqual(["/two-step-code"]);

    const { client, analytics } = await show(<TwoStepCodeRoute />, {
      before: async (client) => {
        await turnOnTwoStep(client);
        await client.signOut();
        await client.signIn({ email: "you@example.com", password: localPassword });
      },
    });
    await page.getByRole("textbox", { name: "Code" }).fill(localAuthenticatorCode);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect.poll(() => signedInEvents(analytics.read())).toEqual(["signed_in"]);
    expect((await client.session())?.account.twoFactorEnabled).toBe(true);
  });

  describe("with Apple and Google", () => {
    test("signs in with Apple and records the sign-in", async () => {
      const { client, analytics } = await show(<SignInRoute />, { signedOut: true });
      await page.getByRole("button", { name: "Continue with Apple" }).click();
      await expect.poll(() => signedInEvents(analytics.read())).toEqual(["signed_in"]);
      expect((await client.session())?.account.email).toBe("local@privaterelay.appleid.com");
    });

    test("signs in with Google, in Portuguese", async () => {
      const { client, nativeSignIn } = await show(<SignInRoute />, {
        signedOut: true,
        locale: "pt-BR",
      });
      await page.getByRole("button", { name: "Continuar com o Google" }).click();
      await expect
        .poll(async () => (await client.session())?.account.email)
        .toBe("local.person@gmail.com");
      expect(nativeSignIn.asked()).toEqual(["google"]);
    });

    test("stays on sign-in without a word when the person closes Apple's sheet", async () => {
      const { client, analytics, nativeSignIn } = await show(<SignInRoute />, { signedOut: true });
      nativeSignIn.cancelNext("apple");
      await page.getByRole("button", { name: "Continue with Apple" }).click();
      await expect.poll(() => nativeSignIn.asked()).toEqual(["apple"]);
      await expect.element(page.getByRole("button", { name: "Continue with Apple" })).toBeEnabled();
      expect(page.getByRole("alert").elements()).toHaveLength(0);
      expect(analytics.read()).toEqual([]);
      expect(await client.session()).toBeNull();
    });

    test("shows only email and password where the phone offers neither", async () => {
      await show(<SignInRoute />, { signedOut: true, nativeSignIn: { providers: [] } });
      await expect.element(page.getByRole("button", { name: "Sign in" })).toBeVisible();
      expect(page.getByRole("button", { name: /Continue with/ }).elements()).toHaveLength(0);
    });
  });
});
