import { sandboxPassword } from "@quintal/api/sandbox/address";
import { describe, expect, test } from "vitest";
import type { BrowserSignIn, BrowserSignInOutcome } from "../contracts/desktop-sign-in.ts";
import { page } from "vitest/browser";
import { exampleAccount } from "../testing/example-product.ts";
import { turnOnTwoStep } from "../testing/example-sandbox.ts";
import { useAccountPagesTest } from "./testing/screen.tsx";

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
    await signInAs("you@example.com", sandboxPassword);
    await expect.element(page.getByText("Signed in")).toBeVisible();
    expect(places).toEqual(["signedIn"]);
    expect((await client.session())?.account.email).toBe("you@example.com");
  });

  test("marks the email, not the password, when the email doesn't look right", async () => {
    await show("signIn");
    await signInAs("you@", sandboxPassword);
    const problem = page.getByRole("alert");
    await expect.element(problem).toHaveTextContent("That email address doesn't look right.");
    await expect.element(email()).toHaveAttribute("aria-invalid", "true");
    await expect.element(password()).not.toHaveAttribute("aria-invalid");
    expect(before(problem, password().element())).toBeTruthy();
  });

  test("asks for the authenticator code after the password when two-step is on", async () => {
    const { account, client, places } = await show("signIn", { before: turnOnTwoStep });
    await signInAs("you@example.com", sandboxPassword);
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
    await enterCode(await account.authenticatorCode());
    await expect.poll(() => places).toEqual(["signedIn"]);
    expect((await client.session())?.account.email).toBe("you@example.com");
  });

  test("accepts a backup code instead of the authenticator code", async () => {
    let backupCodes: string[] = [];
    const { client } = await show("signIn", {
      before: async (...example) => {
        backupCodes = await turnOnTwoStep(...example);
      },
    });
    await signInAs("you@example.com", sandboxPassword);
    await enterCode(backupCodes[2] ?? "");
    await expect.poll(() => client.session()).not.toBeNull();
  });

  describe("with Apple and Google", () => {
    test("opens the provider's page that returns to where the product asked", async () => {
      const { opened, places } = await show("signIn", { social: ["apple", "google"] });
      await page.getByRole("button", { name: "Continue with Google" }).click();
      await expect.poll(() => opened).toHaveLength(1);
      const link = new URL(opened[0] ?? "");
      const google = new URL(link.searchParams.get("to") ?? "");
      expect(google.host).toBe("accounts.google.com");
      expect(google.searchParams.get("redirect_uri")).toBe(
        `${location.origin}/api/auth/callback/google`,
      );
      expect(places).toEqual([]);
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

    test("says when the provider's page can't be opened, and lets the person try again", async () => {
      const { account, opened, failed } = await show("signIn", { social: ["apple"] });
      account.failNext(
        "socialSignInLink",
        exampleAccount.failures.refused(429, { error: "too_many_requests" }),
      );
      const apple = page.getByRole("button", { name: "Continue with Apple" });
      await apple.click();
      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent("Too many tries at once. Wait a minute and try again.");
      expect(opened).toEqual([]);
      expect(failed).toEqual([{ method: "apple", code: "too_many_requests" }]);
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
      const { opened, failed } = await show("signIn", {
        social: ["google"],
        inBrowser: browser.inBrowser,
      });
      await google().click();
      await page.getByRole("button", { name: "Cancel" }).click();
      await expect.element(google()).toBeEnabled();
      expect(page.getByRole("status").elements()).toHaveLength(0);
      expect(page.getByRole("alert").elements()).toHaveLength(0);
      expect(failed).toEqual([]);
      await google().click();
      expect(browser.started).toEqual(["google", "google"]);
      browser.finish("signed_in");
      await expect.poll(() => opened).toEqual(["/after-sign-in"]);
    });

    test("says when signing in didn't finish, in both languages, and lets the person try again", async () => {
      const browser = desktopBrowser();
      const { opened, failed } = await show("signIn", {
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
      expect(failed).toEqual([{ method: "apple", code: "unexpected" }]);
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
