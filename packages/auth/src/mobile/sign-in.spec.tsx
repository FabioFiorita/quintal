import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { screenReaderAnnouncements } from "@quintal/mobile-testing/react-native";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import {
  localAuthenticatorCode,
  localIdToken,
  localPassword,
  type SocialIdentity,
} from "../client/adapters/local.ts";
import type { AccountClient } from "../client/account.ts";
import type { SocialProvider } from "../contracts/schemas.ts";
import { AppleSignInUnfinished, type SocialCredential } from "../native-sign-in/native-sign-in.ts";
import { useAccountTestScreen } from "./testing/screen.tsx";

async function turnOnTwoStep(client: AccountClient) {
  await client.setUpTwoFactor({ password: localPassword });
  await client.confirmTwoFactor({ code: localAuthenticatorCode });
}

describe("sign-in on the phone", () => {
  const { showSignIn } = useAccountTestScreen();

  async function signIn(
    password: string,
    { email = "Email", label = "Password", submit = "Sign in" } = {},
  ) {
    await page.getByRole("textbox", { name: email }).fill("you@example.com");
    await page.getByLabelText(label).fill(password);
    await page.getByRole("button", { name: submit }).click();
  }

  async function enterCode(code: string, { label = "Code", submit = "Continue" } = {}) {
    await page.getByRole("textbox", { name: label }).fill(code);
    await page.getByRole("button", { name: submit }).click();
  }

  function above(problem: ReturnType<typeof page.getByRole>, field: Element) {
    return problem.element().compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING;
  }

  test("asks for the authenticator code after the password when two-step is on", async () => {
    const { client, signedIn, showTwoStepCode } = await showSignIn({ before: turnOnTwoStep });
    await signIn(localPassword);
    await expect.poll(() => routerNavigations()).toEqual(["/two-step-code"]);
    showTwoStepCode();
    await expect.element(page.getByRole("heading")).toHaveTextContent("Two-step sign-in");
    expect(await client.session()).toBeNull();
    await enterCode("000000");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That code isn't right. Check the app and try again.");
    expect(signedIn).toEqual([]);
    await enterCode(localAuthenticatorCode);
    await expect.poll(() => signedIn).toEqual(["signed_in"]);
    expect((await client.session())?.account.email).toBe("you@example.com");
  });

  test("opens on creating an account when a flow asks, and says email was the way in", async () => {
    const { client, signedIn, started } = await showSignIn({ startIn: "signUp" });
    await expect.element(page.getByRole("button", { name: "Create account" })).toBeVisible();
    await expect
      .element(page.getByRole("link", { name: "Forgot password?" }))
      .not.toBeInTheDocument();
    await page.getByRole("textbox", { name: "Email" }).fill("new@example.com");
    await page.getByLabelText("Password").fill("short");
    await page.getByRole("button", { name: "Create account" }).click();
    expect(started).toEqual([]);
    await page.getByLabelText("Password").fill(localPassword);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect.poll(() => signedIn).toEqual(["signed_in"]);
    expect(started).toEqual(["email"]);
    expect((await client.session())?.account).toMatchObject({
      email: "new@example.com",
      emailVerified: false,
    });
  });

  test("signs in and reports it once", async () => {
    const { client, signedIn } = await showSignIn();
    await signIn(localPassword);
    await expect.poll(() => client.session()).not.toBeNull();
    expect(signedIn).toEqual(["signed_in"]);
    expect(routerNavigations()).toEqual([]);
  });

  test("shows an email that already has an account under the email field", async () => {
    await showSignIn({ startIn: "signUp" });
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill("long enough");
    await page.getByRole("button", { name: "Create account" }).click();
    const problem = page.getByRole("alert");
    await expect
      .element(problem)
      .toHaveTextContent("There's already an account with that email. Sign in instead.");
    expect(above(problem, page.getByLabelText("Password").element())).toBeTruthy();
  });

  test("opens the reset screen with the email already typed", async () => {
    const { showForgotPassword } = await showSignIn();
    await page.getByRole("textbox", { name: "Email" }).fill(" you@example.com ");
    await page.getByText("Forgot password?").click();
    const params = { email: "you@example.com" };
    expect(routerNavigations()).toEqual([{ pathname: "/forgot-password", params }]);
    setRouterHistory({ params });
    showForgotPassword();
    await expect.element(page.getByRole("heading")).toHaveTextContent("Reset your password");
    await expect
      .element(page.getByRole("textbox", { name: "Email" }))
      .toHaveValue("you@example.com");
    expect(page.getByText("Back to sign in").elements()).toHaveLength(0);
  });

  test("emails a reset link and says where it went", async () => {
    const { showForgotPassword } = await showSignIn();
    showForgotPassword();
    await expect.element(page.getByRole("heading")).toHaveTextContent("Reset your password");
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That email address doesn't look right.");
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect
      .element(
        page.getByText(
          "If you@example.com has a Example account, a link is on its way. It works for 1 hour.",
        ),
      )
      .toBeVisible();
  });

  test("marks the account fields so iOS AutoFill and password managers fill and save the login", async () => {
    async function expectAutofill(label: string, autoComplete: string, textContentType: string) {
      const field = page.getByLabelText(label);
      await expect.element(field).toHaveAttribute("autocomplete", autoComplete);
      await expect.element(field).toHaveAttribute("data-text-content-type", textContentType);
    }
    await showSignIn({ startIn: "signIn" });
    await expectAutofill("Email", "username", "username");
    await expectAutofill("Password", "current-password", "password");
    await page.getByRole("button", { name: "Create an account" }).click();
    await expect.element(page.getByRole("button", { name: "Create account" })).toBeVisible();
    await expectAutofill("Email", "username", "username");
    await expectAutofill("Password", "new-password", "newPassword");
  });

  describe("with Apple and Google", () => {
    const relay: SocialIdentity = {
      subject: "001234.apple-subject",
      email: "x7k2p9q4mz@privaterelay.appleid.com",
      privateEmail: true,
    };
    const google: SocialIdentity = { subject: "1087654321", email: "ana@example.com" };

    function providers(answer: (provider: SocialProvider) => Promise<SocialCredential | null>) {
      const asked: SocialProvider[] = [];
      return {
        asked,
        nativeSignIn: {
          providers: ["apple", "google"] as const,
          credential: async (provider: SocialProvider) => {
            asked.push(provider);
            return answer(provider);
          },
        },
      };
    }

    const signedInAs = async (provider: SocialProvider) => ({
      idToken: localIdToken(provider, provider === "apple" ? relay : google),
      name: provider === "apple" ? { given: "Ana", family: "Lima" } : undefined,
    });

    test("signs in with Apple's Hide My Email and reports it once", async () => {
      const { nativeSignIn } = providers(signedInAs);
      const { client, signedIn } = await showSignIn({ nativeSignIn });
      await page.getByRole("button", { name: "Continue with Apple" }).click();
      await expect.poll(() => signedIn).toEqual(["signed_in"]);
      expect((await client.session())?.account).toMatchObject({
        email: relay.email,
        name: "Ana Lima",
        emailVerified: true,
      });
    });

    test("signs in with Google, in Portuguese", async () => {
      const { nativeSignIn, asked } = providers(signedInAs);
      const { client, signedIn, started } = await showSignIn({
        nativeSignIn,
        startIn: "signIn",
        locale: "pt-BR",
      });
      await page.getByRole("button", { name: "Continuar com o Google" }).click();
      await expect.poll(() => signedIn).toEqual(["signed_in"]);
      expect(asked).toEqual(["google"]);
      expect(started).toEqual(["google"]);
      expect((await client.session())?.account.email).toBe(google.email);
    });

    test("locks Apple, Google and Sign in with Apple working from the tap, and keeps them locked once signed in", async () => {
      let answer: (credential: SocialCredential | null) => void = () => undefined;
      const { nativeSignIn } = providers(
        () =>
          new Promise((resolve) => {
            answer = resolve;
          }),
      );
      const { signedIn } = await showSignIn({ nativeSignIn, startIn: "signIn" });
      const apple = page.getByRole("button", { name: "Continue with Apple" });
      const google = page.getByRole("button", { name: "Continue with Google" });
      const submit = page.getByRole("button", { name: "Sign in", exact: true });
      await apple.click();
      await expect.element(apple).toHaveAttribute("aria-busy", "true");
      await expect.element(apple).toHaveAttribute("aria-disabled", "true");
      await expect.element(google).toHaveAttribute("aria-disabled", "true");
      await expect.element(google).not.toHaveAttribute("aria-busy", "true");
      await expect.element(submit).toHaveAttribute("aria-disabled", "true");
      answer(await signedInAs("apple"));
      await expect.poll(() => signedIn).toEqual(["signed_in"]);
      await expect.element(apple).toHaveAttribute("aria-busy", "true");
      await expect.element(google).toHaveAttribute("aria-disabled", "true");
      await expect.element(submit).toHaveAttribute("aria-disabled", "true");
    });

    test("stays quiet when the person cancels, and lets them try again", async () => {
      let answer: SocialCredential | null = null;
      const { nativeSignIn, asked } = providers(async () => answer);
      const { signedIn } = await showSignIn({ nativeSignIn });
      const apple = page.getByRole("button", { name: "Continue with Apple" });
      await apple.click();
      await expect.poll(() => asked).toEqual(["apple"]);
      await expect.element(apple).toBeEnabled();
      expect(page.getByRole("alert").elements()).toHaveLength(0);
      expect(signedIn).toEqual([]);
      answer = await signedInAs("apple");
      await apple.click();
      await expect.poll(() => signedIn).toEqual(["signed_in"]);
    });

    test("says to check the Apple Account when Apple's sign-in doesn't finish", async () => {
      const { nativeSignIn } = providers(async () => {
        throw new AppleSignInUnfinished();
      });
      const { signedIn } = await showSignIn({ nativeSignIn });
      await page.getByRole("button", { name: "Continue with Apple" }).click();
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent(
          "Sign in with Apple didn't finish. Check that this device is signed in to an Apple Account in Settings, then try again.",
        );
      expect(signedIn).toEqual([]);
    });

    test("says when the sign-in doesn't go through", async () => {
      const { nativeSignIn } = providers(async () => ({ idToken: "not-a-token" }));
      const { client, signedIn } = await showSignIn({ nativeSignIn });
      await page.getByRole("button", { name: "Continue with Google" }).click();
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent("That took too long. Sign in again.");
      expect(signedIn).toEqual([]);
      expect(await client.session()).toBeNull();
      await expect
        .element(page.getByRole("button", { name: "Continue with Google" }))
        .toBeEnabled();
      await expect
        .element(page.getByRole("button", { name: "Continue with Google" }))
        .not.toHaveAttribute("aria-busy", "true");
    });

    describe("when the product asks for a yes before creating an account", () => {
      const agreement = {
        label: "I agree that Example can store my lists.",
        problem: "Tick the box to create your account.",
        policy: <a href="#policy">Privacy Policy</a>,
      };
      const agree = () => page.getByRole("checkbox", { name: agreement.label });
      const newAccount = {
        Apple: () => page.getByRole("button", { name: "Continue with Apple" }).click(),
        Google: () => page.getByRole("button", { name: "Continue with Google" }).click(),
        email: () => page.getByRole("button", { name: "Create account" }).click(),
      };

      test.each(["Apple", "Google", "email"] as const)(
        "%s starts nothing until the box is ticked, says so on screen and to screen readers, then creates the account",
        async (way) => {
          const { nativeSignIn, asked } = providers(signedInAs);
          const { client, signedIn, started } = await showSignIn({
            nativeSignIn,
            startIn: "signUp",
            agreement,
          });
          await expect.element(agree()).not.toBeChecked();
          expect(
            above(agree(), page.getByRole("button", { name: /Apple/ }).element()),
          ).toBeTruthy();
          await expect.element(page.getByRole("link", { name: "Privacy Policy" })).toBeVisible();
          if (way === "email") {
            await page.getByRole("textbox", { name: "Email" }).fill("new@example.com");
            await page.getByLabelText("Password").fill("long enough password");
          }
          await newAccount[way]();
          await expect.element(page.getByRole("alert")).toHaveTextContent(agreement.problem);
          expect(screenReaderAnnouncements()).toEqual([agreement.problem]);
          expect({ asked, started, signedIn }).toEqual({ asked: [], started: [], signedIn: [] });
          expect(await client.session()).toBeNull();

          await agree().click();
          await expect.element(agree()).toBeChecked();
          await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
          await newAccount[way]();
          await expect.poll(() => signedIn).toEqual(["signed_in"]);
          expect(await client.session()).not.toBeNull();
        },
      );

      test("signing in shows no box and needs none", async () => {
        const { nativeSignIn } = providers(signedInAs);
        const { signedIn } = await showSignIn({ nativeSignIn, startIn: "signUp", agreement });
        await page.getByRole("button", { name: "I already have an account" }).click();
        await expect.element(agree()).not.toBeInTheDocument();
        await expect
          .element(page.getByRole("link", { name: "Privacy Policy" }))
          .not.toBeInTheDocument();
        await page.getByRole("button", { name: "Continue with Apple" }).click();
        await expect.poll(() => signedIn).toEqual(["signed_in"]);
      });
    });
  });
});
