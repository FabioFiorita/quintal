import { screenReaderAnnouncements } from "@quintal/mobile-testing/react-native";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  localAuthenticatorCode,
  localIdToken,
  localPassword,
  type SocialIdentity,
} from "../client/adapters/local.ts";
import type { AccountClient } from "../client/account.ts";
import type { SocialProvider } from "../contracts/schemas.ts";
import { AppleSignInUnfinished } from "../native-sign-in/native-sign-in.ts";
import type { SocialCredential } from "./sign-in.tsx";
import { useAccountTestScreen } from "./testing/screen.tsx";

async function turnOnTwoStep(client: AccountClient) {
  await client.setUpTwoFactor({ password: localPassword });
  await client.confirmTwoFactor({ code: localAuthenticatorCode });
}

describe("sign-in on the phone", () => {
  const { showSignIn, showForgotPassword } = useAccountTestScreen();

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
    const { client, signedIn, steps, showNextStep } = await showSignIn({ before: turnOnTwoStep });
    await signIn(localPassword);
    await expect.poll(() => steps).toEqual([{ screen: "two-step-code" }]);
    showNextStep();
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

  test("asks for the code in Portuguese", async () => {
    const { steps, showNextStep } = await showSignIn({ before: turnOnTwoStep, locale: "pt-BR" });
    await signIn(localPassword, { email: "E-mail", label: "Senha", submit: "Entrar" });
    await expect.poll(() => steps).toHaveLength(1);
    showNextStep();
    await expect.element(page.getByRole("heading")).toHaveTextContent("Verificação em duas etapas");
    await enterCode("000000", { label: "Código", submit: "Continuar" });
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Esse código não está certo. Confira o app e tente de novo.");
  });

  test("accepts a backup code instead of the authenticator code", async () => {
    const { client, steps, showNextStep } = await showSignIn({ before: turnOnTwoStep });
    await signIn(localPassword);
    await expect.poll(() => steps).toHaveLength(1);
    showNextStep();
    await expect
      .element(page.getByRole("textbox", { name: "Code" }))
      .not.toHaveAttribute("inputmode", "numeric");
    await enterCode("local-backup-3");
    await expect.poll(() => client.session()).not.toBeNull();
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

  test("the sign-in screen only signs in, so accounts start in the first run, with Forgot password as a link under the password field", async () => {
    await showSignIn();
    await expect.element(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    expect(page.getByText("Create an account").elements()).toHaveLength(0);
    const forgot = page.getByRole("link", { name: "Forgot password?" });
    expect(
      page.getByLabelText("Password").element().compareDocumentPosition(forgot.element()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(page.getByRole("link").elements()).toHaveLength(1);
  });

  test("the first run's form switches between creating an account and signing in with a button", async () => {
    await showSignIn({ startIn: "signUp", locale: "pt-BR" });
    await page.getByRole("button", { name: "Já tenho conta" }).click();
    await expect.element(page.getByRole("button", { name: "Entrar" })).toBeVisible();
    await expect.element(page.getByRole("link", { name: "Esqueceu a senha?" })).toBeVisible();
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect
      .element(page.getByRole("link", { name: "Esqueceu a senha?" }))
      .not.toBeInTheDocument();
  });

  const pinned = () => page.getByTestId("keyboard-sticky");
  const room = () =>
    Number(
      page
        .getByTestId("keyboard-aware-scroll")
        .element()
        .getAttribute("data-keyboard-bottom-offset"),
    );

  async function settled(read: () => number) {
    let last = Number.NaN;
    await expect
      .poll(() => {
        const now = read();
        const same = now === last;
        last = now;
        return same;
      })
      .toBe(true);
    return last;
  }

  test("keeps Sign in, then the code step's Continue, pinned above the keyboard while typing", async () => {
    const { steps, showNextStep } = await showSignIn({ before: turnOnTwoStep });
    await expect.element(pinned().getByRole("button", { name: "Sign in" })).toBeVisible();
    await signIn(localPassword);
    await expect.poll(() => steps).toHaveLength(1);
    showNextStep();
    await expect.element(pinned().getByRole("button", { name: "Continue" })).toBeVisible();
  });

  test("the email's Return goes on to the password, and the password's Return signs in", async () => {
    const { signedIn } = await showSignIn();
    const email = page.getByRole("textbox", { name: "Email" });
    await expect.element(email).toHaveAttribute("enterkeyhint", "next");
    await email.fill("you@example.com");
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByLabelText("Password")).toHaveFocus();
    await page.getByLabelText("Password").fill(localPassword);
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => signedIn).toEqual(["signed_in"]);
  });

  test("keeps Email me a link pinned above the keyboard while typing", async () => {
    await showForgotPassword();
    await expect.element(pinned().getByRole("button", { name: "Email me a link" })).toBeVisible();
  });

  test("signs in and reports it once", async () => {
    const { client, signedIn, steps } = await showSignIn();
    await signIn(localPassword);
    await expect.poll(() => client.session()).not.toBeNull();
    expect(signedIn).toEqual(["signed_in"]);
    expect(steps).toEqual([]);
  });

  test("says when the password is wrong", async () => {
    await showSignIn();
    await signIn("not the password");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That email and password don't match.");
  });

  test("says when the password is wrong, in Portuguese", async () => {
    await showSignIn({ locale: "pt-BR" });
    await signIn("not the password", { email: "E-mail", label: "Senha", submit: "Entrar" });
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Esse e-mail e essa senha não combinam.");
  });

  test("shows a missing email under the email field, not the password", async () => {
    await showSignIn({ startIn: "signUp" });
    await page.getByLabelText("Password").fill("long enough");
    await page.getByRole("button", { name: "Create account" }).click();
    const problem = page.getByRole("alert");
    await expect.element(problem).toHaveTextContent("That email address doesn't look right.");
    expect(above(problem, page.getByLabelText("Password").element())).toBeTruthy();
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

  test("asks for a longer password before creating the account, in Portuguese, in place of the length hint", async () => {
    const { client } = await showSignIn({ locale: "pt-BR", startIn: "signUp" });
    await expect.element(page.getByText("Pelo menos 8 caracteres.")).toBeVisible();
    await page.getByRole("textbox", { name: "E-mail" }).fill("new@example.com");
    await page.getByLabelText("Senha").fill("short");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Use pelo menos 8 caracteres na senha.");
    expect(page.getByText("Pelo menos 8 caracteres.").elements()).toEqual([]);
    expect(await client.session()).toBeNull();
  });

  test("opens the reset screen with the email already typed", async () => {
    const { steps, showNextStep } = await showSignIn();
    await page.getByRole("textbox", { name: "Email" }).fill(" you@example.com ");
    await page.getByText("Forgot password?").click();
    expect(steps).toEqual([{ screen: "forgot-password", email: "you@example.com" }]);
    showNextStep();
    await expect.element(page.getByRole("heading")).toHaveTextContent("Reset your password");
    await expect
      .element(page.getByRole("textbox", { name: "Email" }))
      .toHaveValue("you@example.com");
    expect(page.getByText("Back to sign in").elements()).toHaveLength(0);
  });

  test("emails a reset link and says where it went", async () => {
    await showForgotPassword();
    await expect.element(page.getByRole("heading")).toHaveTextContent("Reset your password");
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That email address doesn't look right.");
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect
      .element(page.getByText("If you@example.com has an Example account, a link is on its way."))
      .toBeVisible();
  });

  test("emails a reset link, in Portuguese", async () => {
    await showForgotPassword({ locale: "pt-BR" });
    await page.getByRole("textbox", { name: "E-mail" }).fill("you@example.com");
    await page.getByRole("button", { name: "Me envie um link" }).click();
    await expect
      .element(
        page.getByText("Se you@example.com tiver uma conta no Example, um link está a caminho."),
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

  test("marks the reset email field for AutoFill", async () => {
    await showForgotPassword();
    await expect
      .element(page.getByLabelText("Email"))
      .toHaveAttribute("data-text-content-type", "username");
    await expect.element(page.getByLabelText("Email")).toHaveAttribute("autocomplete", "username");
  });

  test("shows the product's logo under its name when the product passes one", async () => {
    await showSignIn({ brand: { name: "Example", logo: <span>E</span> } });
    await expect.element(page.getByLabelText("Example")).toHaveTextContent("E");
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
        social: {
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
      const { social } = providers(signedInAs);
      const { client, signedIn } = await showSignIn({ social });
      await page.getByRole("button", { name: "Continue with Apple" }).click();
      await expect.poll(() => signedIn).toEqual(["signed_in"]);
      expect((await client.session())?.account).toMatchObject({
        email: relay.email,
        name: "Ana Lima",
        emailVerified: true,
      });
    });

    test("signs in with Google, in Portuguese", async () => {
      const { social, asked } = providers(signedInAs);
      const { client, signedIn, started } = await showSignIn({ social, locale: "pt-BR" });
      await page.getByRole("button", { name: "Continuar com o Google" }).click();
      await expect.poll(() => signedIn).toEqual(["signed_in"]);
      expect(asked).toEqual(["google"]);
      expect(started).toEqual(["google"]);
      expect((await client.session())?.account.email).toBe(google.email);
    });

    test("locks Apple, Google and Sign in with Apple working from the tap, and keeps them locked once signed in", async () => {
      let answer: (credential: SocialCredential | null) => void = () => undefined;
      const { social } = providers(
        () =>
          new Promise((resolve) => {
            answer = resolve;
          }),
      );
      const { signedIn } = await showSignIn({ social });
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
      const { social, asked } = providers(async () => answer);
      const { signedIn } = await showSignIn({ social });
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
      const { social } = providers(async () => {
        throw new AppleSignInUnfinished();
      });
      const { signedIn } = await showSignIn({ social });
      await page.getByRole("button", { name: "Continue with Apple" }).click();
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent(
          "Sign in with Apple didn't finish. Check that this device is signed in to an Apple Account in Settings, then try again.",
        );
      expect(signedIn).toEqual([]);
    });

    test("says when the sign-in doesn't go through", async () => {
      const { social } = providers(async () => ({ idToken: "not-a-token" }));
      const { client, signedIn } = await showSignIn({ social });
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

    test("says when the provider's own sheet fails, in Portuguese", async () => {
      const { social } = providers(async () => {
        throw new Error("The authorization attempt failed.");
      });
      await showSignIn({ social, locale: "pt-BR" });
      await page.getByRole("button", { name: "Continuar com a Apple" }).click();
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent("Algo deu errado. Tente de novo.");
    });

    test("puts Apple first and leaves the keyboard down so both buttons stay in view", async () => {
      const { social } = providers(signedInAs);
      await showSignIn({ social: { ...social, providers: ["google", "apple"] } });
      await expect
        .element(page.getByRole("button", { name: "Continue with Google" }))
        .toBeVisible();
      const buttons = page.getByRole("button", { name: /Continue with/ }).elements();
      expect(buttons.map((button) => button.textContent)).toEqual([
        "Continue with Apple",
        "Continue with Google",
      ]);
      await expect.element(page.getByLabelText("Email")).not.toHaveFocus();
    });

    test("creating an account puts Apple and Google first, with the password and Create account once the email is tapped, and keeps them", async () => {
      const { social } = providers(signedInAs);
      await showSignIn({ social, startIn: "signUp" });
      await expect.element(page.getByRole("button", { name: "Continue with Apple" })).toBeVisible();
      expect(page.getByLabelText("Password").elements()).toEqual([]);
      expect(page.getByRole("button", { name: "Create account" }).elements()).toEqual([]);
      const email = page.getByRole("textbox", { name: "Email" });
      await email.click();
      await expect.element(page.getByLabelText("Password")).toBeVisible();
      await expect.element(page.getByRole("button", { name: "Create account" })).toBeVisible();
      email.element().blur();
      await expect.element(email).not.toHaveFocus();
      await expect.element(page.getByLabelText("Password")).toBeVisible();
      await page.getByRole("button", { name: "I already have an account" }).click();
      await expect.element(page.getByLabelText("Password")).toBeVisible();
      await expect.element(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    });

    test("creating an account pins its one Create account above the keyboard once the email is tapped", async () => {
      const pinned = () => page.getByTestId("keyboard-sticky");
      const { social } = providers(signedInAs);
      await showSignIn({ social, startIn: "signUp" });
      await expect
        .element(pinned().getByRole("button", { name: "I already have an account" }))
        .toBeVisible();
      await page.getByRole("textbox", { name: "Email" }).click();
      await expect.element(pinned().getByRole("button", { name: "Create account" })).toBeVisible();
      expect(page.getByRole("button", { name: "Create account" }).elements()).toHaveLength(1);
      await page.getByRole("button", { name: "I already have an account" }).click();
      await expect.element(pinned().getByRole("button", { name: "Sign in" })).toBeVisible();
      expect(page.getByRole("button", { name: "Sign in" }).elements()).toHaveLength(1);
    });

    test("creating an account brings Create account and the password with the tap on the email, so the first letter changes neither the pinned buttons nor the room above them", async () => {
      const buttons = () =>
        [...pinned().element().querySelectorAll("button")].map((button) => button.textContent);
      const { social } = providers(signedInAs);
      await showSignIn({ social, startIn: "signUp" });
      const email = page.getByRole("textbox", { name: "Email" });
      await email.click();
      await expect.element(pinned().getByRole("button", { name: "Create account" })).toBeVisible();
      await expect.element(page.getByLabelText("Password")).toBeVisible();
      const tapped = { buttons: buttons(), room: await settled(room) };
      expect(tapped.buttons).toEqual(["Create account", "I already have an account"]);
      await userEvent.keyboard("n");
      await expect.element(email).toHaveValue("n");
      expect({ buttons: buttons(), room: await settled(room) }).toEqual(tapped);
    });

    test("creating an account keeps room for the password above the pinned buttons while the email has focus, so the password shows above them", async () => {
      const { social } = providers(signedInAs);
      await showSignIn({ social, startIn: "signUp" });
      await page.getByRole("textbox", { name: "Email" }).click();
      const password = page.getByLabelText("Password");
      await expect.element(password).toBeVisible();
      const withEmail = await settled(room);
      await password.click();
      await expect.element(password).toHaveFocus();
      await expect.poll(room).toBeLessThan(withEmail);
    });

    test("creating an account without a password moves to the password and keeps its problem in view above the pinned buttons", async () => {
      const { social } = providers(signedInAs);
      const { client } = await showSignIn({ social, startIn: "signUp" });
      await page.getByRole("textbox", { name: "Email" }).fill("new@example.com");
      const password = page.getByLabelText("Password");
      await password.click();
      const typing = await settled(room);
      await pinned().getByRole("button", { name: "Create account" }).click();
      await expect.element(page.getByRole("alert")).toBeVisible();
      await expect.element(password).toHaveFocus();
      await expect.poll(room).toBeGreaterThan(typing);
      expect(await client.session()).toBeNull();
    });

    test("creating an account with a mistyped email moves back to the email", async () => {
      const { social } = providers(signedInAs);
      await showSignIn({ social, startIn: "signUp" });
      await page.getByRole("textbox", { name: "Email" }).fill("new@");
      await page.getByLabelText("Password").fill("long enough password");
      await pinned().getByRole("button", { name: "Create account" }).click();
      await expect.element(page.getByRole("alert")).toBeVisible();
      await expect.element(page.getByRole("textbox", { name: "Email" })).toHaveFocus();
    });

    test("creating an account, the email's Return goes on to the password once an email is typed", async () => {
      const { social } = providers(signedInAs);
      await showSignIn({ social, startIn: "signUp" });
      const email = page.getByRole("textbox", { name: "Email" });
      await email.fill("new@example.com");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByLabelText("Password")).toHaveFocus();
    });

    test("creating an account keeps the password away while Google's sheet is open", async () => {
      let answer: (credential: SocialCredential | null) => void = () => undefined;
      const { social, asked } = providers(
        () =>
          new Promise((resolve) => {
            answer = resolve;
          }),
      );
      await showSignIn({ social, startIn: "signUp" });
      const google = page.getByRole("button", { name: "Continue with Google" });
      await google.click();
      await expect.poll(() => asked).toEqual(["google"]);
      await expect.element(google).toHaveAttribute("aria-busy", "true");
      expect(page.getByLabelText("Password").elements()).toEqual([]);
      expect(page.getByRole("button", { name: "Create account" }).elements()).toEqual([]);
      answer(null);
      await expect.element(google).toBeEnabled();
      expect(page.getByLabelText("Password").elements()).toEqual([]);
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
          const { social, asked } = providers(signedInAs);
          const { client, signedIn, started } = await showSignIn({
            social,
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

      test("a box scrolled out of view comes back with its problem, on every try", async () => {
        const { social } = providers(signedInAs);
        const policy = <div style={{ height: 600 }}>{agreement.policy}</div>;
        await showSignIn({ social, startIn: "signUp", agreement: { ...agreement, policy } });
        await page.viewport(375, 300);
        await page.getByRole("textbox", { name: "Email" }).fill("new@example.com");
        const form = page.getByTestId("scroll-view");
        for (const attempt of ["first", "second"]) {
          form.element().scrollTop = form.element().scrollHeight;
          await expect
            .poll(() => form.element().scrollTop, { message: attempt })
            .toBeGreaterThan(0);
          await newAccount.email();
          await expect.poll(() => form.element().scrollTop, { message: attempt }).toBe(0);
        }
      });

      test("signing in shows no box and needs none", async () => {
        const { social } = providers(signedInAs);
        const { signedIn } = await showSignIn({ social, startIn: "signUp", agreement });
        await page.getByRole("button", { name: "I already have an account" }).click();
        await expect.element(agree()).not.toBeInTheDocument();
        await expect
          .element(page.getByRole("link", { name: "Privacy Policy" }))
          .not.toBeInTheDocument();
        await page.getByRole("button", { name: "Continue with Apple" }).click();
        await expect.poll(() => signedIn).toEqual(["signed_in"]);
      });
    });

    test("creating an account asks for no yes when the product passes none", async () => {
      const { social } = providers(signedInAs);
      const { signedIn } = await showSignIn({ social, startIn: "signUp" });
      await page.getByRole("button", { name: "Continue with Apple" }).click();
      await expect.poll(() => signedIn).toEqual(["signed_in"]);
      expect(page.getByRole("checkbox").elements()).toEqual([]);
    });

    test("shows no provider buttons when the product passes none", async () => {
      await showSignIn();
      await expect.element(page.getByRole("button", { name: "Sign in" })).toBeVisible();
      expect(page.getByRole("button", { name: /Continue with/ }).elements()).toHaveLength(0);
      expect(page.getByText("or", { exact: true }).elements()).toHaveLength(0);
    });

    test("sets the email form apart from Apple and Google with an or, in both languages", async () => {
      const { social } = providers(signedInAs);
      await showSignIn({ social, locale: "pt-BR" });
      const or = page.getByText("ou", { exact: true });
      await expect.element(or).toBeVisible();
      const google = page.getByRole("button", { name: "Continuar com o Google" }).element();
      const email = page.getByLabelText("E-mail").element();
      expect(
        google.compareDocumentPosition(or.element()) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        or.element().compareDocumentPosition(email) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });
});
