import { describe, expect, test } from "vitest";
import type { BrowserSignIn, BrowserSignInOutcome } from "./social.tsx";
import { page } from "vitest/browser";
import type { AccountClient } from "../client/account.ts";
import { localAuthenticatorCode, localPassword } from "../client/adapters/local.ts";
import { Refused } from "../testing/example-product.ts";
import { useAccountPagesTest } from "./testing/screen.tsx";

async function turnOnTwoStep(client: AccountClient) {
  await client.setUpTwoFactor({ password: localPassword });
  await client.confirmTwoFactor({ code: localAuthenticatorCode });
}

describe("signing in on the web", () => {
  const { show } = useAccountPagesTest();
  const heading = () => page.getByRole("heading", { level: 1 });
  const email = (name = "Email") => page.getByRole("textbox", { name });
  const password = (label = "Password") => page.getByLabelText(label);

  async function signInAs(
    address: string,
    secret: string,
    { emailLabel = "Email", passwordLabel = "Password", submit = "Sign in" } = {},
  ) {
    await email(emailLabel).fill(address);
    await password(passwordLabel).fill(secret);
    await page.getByRole("button", { name: submit, exact: true }).click();
  }

  async function enterCode(code: string, { label = "Code", submit = "Continue" } = {}) {
    await page.getByRole("textbox", { name: label }).fill(code);
    await page.getByRole("button", { name: submit }).click();
  }

  function before(problem: ReturnType<typeof page.getByRole>, field: Element) {
    return problem.element().compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING;
  }

  test("signs in with email and password and reports it once", async () => {
    const { client, places } = await show("signIn");
    await expect.element(heading()).toHaveTextContent("Sign in");
    await signInAs("you@example.com", localPassword);
    await expect.element(page.getByText("Signed in")).toBeVisible();
    expect(places).toEqual(["signedIn"]);
    expect((await client.session())?.account.email).toBe("you@example.com");
  });

  test("marks the password when it doesn't match, and clears the mark when it changes", async () => {
    const { places } = await show("signIn");
    await signInAs("you@example.com", "not the password");
    const problem = page.getByRole("alert");
    await expect.element(problem).toHaveTextContent("That email and password don't match.");
    await expect.element(password()).toHaveAttribute("aria-invalid", "true");
    await expect.element(email()).not.toHaveAttribute("aria-invalid");
    await password().fill("still typing");
    await expect.element(problem).not.toBeInTheDocument();
    await expect.element(password()).not.toHaveAttribute("aria-invalid");
    expect(places).toEqual([]);
  });

  test("marks the email, not the password, when the email doesn't look right", async () => {
    await show("signIn");
    await signInAs("you@", localPassword);
    const problem = page.getByRole("alert");
    await expect.element(problem).toHaveTextContent("That email address doesn't look right.");
    await expect.element(email()).toHaveAttribute("aria-invalid", "true");
    await expect.element(password()).not.toHaveAttribute("aria-invalid");
    expect(before(problem, password().element())).toBeTruthy();
  });

  test("words a failure the product names and falls back for anything else", async () => {
    const { failNext } = await show("signIn");
    failNext("signIn", new Refused(401, "wrong_email_or_password"));
    await signInAs("you@example.com", localPassword);
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That email and password don't match.");
    failNext("signIn", new Error("Offline"));
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Something went wrong. Try again.");
  });

  test("says why when the session ended", async () => {
    await show("signIn", { ended: true });
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("You were signed out. Sign in again.");
  });

  test("asks for the authenticator code after the password when two-step is on", async () => {
    const { client, places } = await show("signIn", { before: turnOnTwoStep });
    await signInAs("you@example.com", localPassword);
    await expect.element(heading()).toHaveTextContent("Two-step sign-in");
    expect(await client.session()).toBeNull();
    await enterCode("000000");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That code isn't right. Check the app and try again.");
    await expect
      .element(page.getByRole("textbox", { name: "Code" }))
      .toHaveAttribute("aria-invalid", "true");
    expect(places).toEqual([]);
    await enterCode(localAuthenticatorCode);
    await expect.poll(() => places).toEqual(["signedIn"]);
    expect((await client.session())?.account.email).toBe("you@example.com");
  });

  test("accepts a backup code instead of the authenticator code", async () => {
    const { client } = await show("signIn", { before: turnOnTwoStep });
    await signInAs("you@example.com", localPassword);
    await enterCode("local-backup-3");
    await expect.poll(() => client.session()).not.toBeNull();
  });

  test("speaks Portuguese, including the two-step code", async () => {
    await show("signIn", { before: turnOnTwoStep, locale: "pt-BR" });
    await expect.element(heading()).toHaveTextContent("Entrar");
    await signInAs("you@example.com", "errada-errada", {
      emailLabel: "E-mail",
      passwordLabel: "Senha",
      submit: "Entrar",
    });
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Esse e-mail e essa senha não combinam.");
    await password("Senha").fill(localPassword);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect.element(heading()).toHaveTextContent("Verificação em duas etapas");
    await enterCode("000000", { label: "Código", submit: "Continuar" });
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Esse código não está certo. Confira o app e tente de novo.");
  });

  test("only signs in, with Forgot password as a link right under the password field", async () => {
    const { places } = await show("signIn");
    const forgot = page.getByRole("link", { name: "Forgot password?" });
    await expect.element(forgot).toHaveAttribute("href", "/forgot-password");
    expect(
      password().element().compareDocumentPosition(forgot.element()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      forgot
        .element()
        .compareDocumentPosition(
          page.getByRole("button", { name: "Sign in", exact: true }).element(),
        ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(page.getByRole("link").elements()).toHaveLength(1);
    expect(page.getByText(/create an account/i).elements()).toHaveLength(0);
    await forgot.click();
    await expect.element(heading()).toHaveTextContent("Reset your password");
    expect(places).toEqual(["forgotPassword"]);
  });

  describe("with Apple and Google", () => {
    test("shows no provider buttons when the product passes none", async () => {
      await show("signIn");
      await expect
        .element(page.getByRole("button", { name: "Sign in", exact: true }))
        .toBeVisible();
      expect(page.getByRole("button", { name: /Continue with/ }).elements()).toHaveLength(0);
      expect(page.getByText("or", { exact: true }).elements()).toHaveLength(0);
    });

    test("sets the email form apart from Apple and Google with an or, in both languages", async () => {
      await show("signIn", { social: ["apple", "google"], locale: "pt-BR" });
      const or = page.getByText("ou", { exact: true });
      await expect.element(or).toBeVisible();
      const google = page.getByRole("button", { name: "Continuar com o Google" }).element();
      const email = page.getByRole("textbox", { name: "E-mail" }).element();
      expect(
        google.compareDocumentPosition(or.element()) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        or.element().compareDocumentPosition(email) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    test("opens the provider's page that returns to where the product asked", async () => {
      const { opened, places } = await show("signIn", { social: ["apple", "google"] });
      await page.getByRole("button", { name: "Continue with Google" }).click();
      await expect.poll(() => opened).toHaveLength(1);
      const link = new URL(opened[0] ?? "");
      expect(link.pathname).toBe("/local-sign-in/google");
      expect(link.searchParams.get("redirect_uri")).toBe(
        "http://example.local/api/auth/callback/google",
      );
      expect(places).toEqual([]);
    });

    test("keeps Apple, Google and Sign in locked, with Google working, until the page leaves", async () => {
      const { opened } = await show("signIn", { social: ["apple", "google"] });
      const google = page.getByRole("button", { name: "Continue with Google" });
      await google.click();
      await expect.poll(() => opened).toHaveLength(1);
      await expect.element(google).toBeDisabled();
      await expect.element(google).toHaveAttribute("aria-busy", "true");
      await expect
        .element(page.getByRole("button", { name: "Continue with Apple" }))
        .toBeDisabled();
      await expect
        .element(page.getByRole("button", { name: "Continue with Apple" }))
        .not.toHaveAttribute("aria-busy");
      await expect
        .element(page.getByRole("button", { name: "Sign in", exact: true }))
        .toBeDisabled();
    });

    test("unlocks the buttons when Back brings the page back from Google", async () => {
      const { opened } = await show("signIn", { social: ["google"] });
      const google = page.getByRole("button", { name: "Continue with Google" });
      await google.click();
      await expect.poll(() => opened).toHaveLength(1);
      await expect.element(google).toBeDisabled();
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      await expect.element(google).toBeEnabled();
      await expect
        .element(page.getByRole("button", { name: "Sign in", exact: true }))
        .toBeEnabled();
    });

    test("offers Apple and Google in Portuguese", async () => {
      const { opened } = await show("signIn", { social: ["apple", "google"], locale: "pt-BR" });
      await page.getByRole("button", { name: "Continuar com a Apple" }).click();
      await expect
        .poll(() => opened.map((url) => new URL(url).pathname))
        .toEqual(["/local-sign-in/apple"]);
      await expect
        .element(page.getByRole("button", { name: "Continuar com o Google" }))
        .toBeVisible();
    });

    test("says when the provider's page can't be opened, and lets the person try again", async () => {
      const { failNext, opened } = await show("signIn", { social: ["apple"] });
      failNext("socialSignInLink", new Refused(429, "too_many_requests"));
      const apple = page.getByRole("button", { name: "Continue with Apple" });
      await apple.click();
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent("Something went wrong. Try again.");
      expect(opened).toEqual([]);
      await apple.click();
      await expect.poll(() => opened).toHaveLength(1);
      expect(page.getByRole("alert").elements()).toHaveLength(0);
    });
  });

  describe("in the person's own browser, from a desktop app", () => {
    function desktopBrowser() {
      const started: string[] = [];
      let settle: (outcome: BrowserSignInOutcome) => void = () => undefined;
      let breaks: (error: Error) => void = () => undefined;
      const inBrowser: BrowserSignIn = {
        start: (provider) => {
          started.push(provider);
          return new Promise((resolve, reject) => {
            settle = resolve;
            breaks = reject;
          });
        },
        cancel: (...copied: unknown[]) => {
          if (copied.length > 0) throw new Error("A desktop bridge can't copy a click event.");
          settle("cancelled");
        },
      };
      return {
        inBrowser,
        started,
        finish: (outcome: BrowserSignInOutcome) => settle(outcome),
        breaks: () => breaks(new Error("The app couldn't open the browser.")),
      };
    }

    const google = () => page.getByRole("button", { name: "Continue with Google" });

    test("waits for the browser with only Cancel, then goes where the product asked", async () => {
      const browser = desktopBrowser();
      const { opened } = await show("signIn", {
        social: ["apple", "google"],
        inBrowser: browser.inBrowser,
      });
      await google().click();
      await expect.element(page.getByRole("status")).toHaveTextContent("Continue in your browser.");
      expect(page.getByRole("button", { name: /Continue with/ }).elements()).toHaveLength(0);
      expect(browser.started).toEqual(["google"]);
      browser.finish("signed_in");
      await expect.poll(() => opened).toEqual(["/after-sign-in"]);
      await expect.element(google()).toBeDisabled();
      await expect
        .element(page.getByRole("button", { name: "Sign in", exact: true }))
        .toBeDisabled();
    });

    test("Cancel brings the buttons back, and trying again starts a new sign-in", async () => {
      const browser = desktopBrowser();
      const { opened } = await show("signIn", { social: ["google"], inBrowser: browser.inBrowser });
      await google().click();
      await page.getByRole("button", { name: "Cancel" }).click();
      await expect.element(google()).toBeEnabled();
      expect(page.getByRole("status").elements()).toHaveLength(0);
      expect(page.getByRole("alert").elements()).toHaveLength(0);
      await google().click();
      expect(browser.started).toEqual(["google", "google"]);
      browser.finish("signed_in");
      await expect.poll(() => opened).toEqual(["/after-sign-in"]);
    });

    test("says when signing in didn't finish, in both languages, and lets the person try again", async () => {
      const browser = desktopBrowser();
      const { opened } = await show("signIn", {
        social: ["apple"],
        inBrowser: browser.inBrowser,
        locale: "pt-BR",
      });
      await page.getByRole("button", { name: "Continuar com a Apple" }).click();
      await expect
        .element(page.getByRole("status"))
        .toHaveTextContent("Continue no seu navegador.");
      await expect.element(page.getByRole("button", { name: "Cancelar" })).toBeVisible();
      browser.finish("failed");
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent("Não deu para entrar. Tente de novo.");
      await expect
        .element(page.getByRole("button", { name: "Continuar com a Apple" }))
        .toBeEnabled();
      expect(opened).toEqual([]);
    });

    test("says when signing in didn't finish, in English", async () => {
      const browser = desktopBrowser();
      await show("signIn", { social: ["google"], inBrowser: browser.inBrowser });
      await google().click();
      browser.finish("failed");
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent("Signing in didn't finish. Try again.");
    });

    test("says it didn't finish when the app can't start the sign-in, and lets the person try again", async () => {
      const browser = desktopBrowser();
      await show("signIn", { social: ["google"], inBrowser: browser.inBrowser });
      await google().click();
      browser.breaks();
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent("Signing in didn't finish. Try again.");
      await expect.element(google()).toBeEnabled();
    });
  });
});
