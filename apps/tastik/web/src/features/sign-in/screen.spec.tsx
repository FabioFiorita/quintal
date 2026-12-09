import { TastikApiError } from "@tastik/client";
import { localPassword } from "@quintal/auth/client/local";
import type { SocialSignInLink } from "@quintal/auth/contracts";
import type { BrowserSignIn, BrowserSignInOutcome } from "@quintal/auth/web";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { openAccountMenu, useTestApp } from "../../testing.tsx";

describe.each([1280, 320])("signing in at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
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
    const client = open("/lists/kitchen", { signedOut: true });
    await expect.element(heading()).toHaveTextContent("Sign in");
    expect(document.documentElement.scrollWidth).toBe(width);
    await signInAs("you@example.com", localPassword);
    await expect
      .element(page.getByRole("button", { name: "Show or hide your lists" }))
      .toBeVisible();
    expect((await client.session())?.account.email).toBe("you@example.com");
    expect(state.router.router.state.location.pathname).toBe("/lists/kitchen");
  });

  test("lands on the lists after signing in", async () => {
    open("/sign-in", { signedOut: true });
    await signInAs("you@example.com", localPassword);
    await expect.element(heading()).toHaveTextContent("Your lists");
    expect(state.analytics.read()).toEqual([
      { event: "screen_viewed", properties: { screen: "sign_in", locale: "en" } },
      { event: "screen_viewed", properties: { screen: "lists", locale: "en" } },
    ]);
  });

  test("gives the same answer for a wrong password and an unknown email", async () => {
    open("/sign-in", { signedOut: true });
    await signInAs("you@example.com", "not-the-password");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That email and password don't match.");
    await signInAs("nobody@example.com", localPassword);
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That email and password don't match.");
    await signInAs("you@", localPassword);
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That email address doesn't look right.");
  });

  test("marks the email, not the password, when the email doesn't look right", async () => {
    open("/sign-in", { signedOut: true });
    await signInAs("you@", localPassword);
    const problem = page.getByRole("alert");
    await expect.element(problem).toHaveTextContent("That email address doesn't look right.");
    await expect.element(email()).toHaveAttribute("aria-invalid", "true");
    await expect.element(password()).not.toHaveAttribute("aria-invalid");
    expect(
      problem.element().compareDocumentPosition(password().element()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("says when there were too many tries or the connection failed", async () => {
    const client = open("/sign-in", { signedOut: true });
    client.failNext("signIn", new TastikApiError(429, { error: "too_many_requests" }));
    await signInAs("you@example.com", localPassword);
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Too many tries at once. Wait a minute and try again.");
    client.failNext("signIn", new Error("Offline"));
    await signIn().click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("That didn't work. Try again.");
  });

  test("only signs in, so new accounts start in the first run, and leads to resetting the password", async () => {
    open("/sign-in?next=%2Flists%2Fkitchen", { signedOut: true });
    await expect.element(signIn()).toBeVisible();
    expect(page.getByText(/create an account/i).elements()).toHaveLength(0);
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect.element(heading()).toHaveTextContent("Reset your password");
  });

  test("sends an old sign-up address to the first run", async () => {
    open("/sign-up?next=%2Flists%2Fkitchen", { signedOut: true });
    await expect.element(heading()).toHaveTextContent("Every list in one place");
    expect(state.router.router.state.location.pathname).toBe("/welcome");
  });

  test("goes back to sign-in, saying why, when the session ends", async () => {
    open("/", {
      before: (client) =>
        client.failNext("listLists", new TastikApiError(401, { error: "not_signed_in" })),
    });
    await expect.element(heading()).toHaveTextContent("Sign in");
    await expect
      .element(page.getByText("You were signed out. Sign in again to see your lists."))
      .toBeVisible();
  });

  test("goes back to sign-in, hiding the lists, when the session ends somewhere else", async () => {
    const client = open("/", {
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

  test("signs out from the account menu", async () => {
    const client = open("/");
    await expect.element(heading()).toHaveTextContent("Your lists");
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect.element(heading()).toHaveTextContent("Every list in one place");
    expect(await client.session()).toBeNull();
    await expect
      .element(page.getByRole("button", { name: /^Your account:/ }))
      .not.toBeInTheDocument();
  });

  test("keeps the menu open on Sign out, locked with a spinner in place of its icon, until the account is out", async () => {
    const client = open("/");
    await expect.element(heading()).toHaveTextContent("Your lists");
    const held = Promise.withResolvers<void>();
    const signOut = client.signOut.bind(client);
    Object.assign(client, {
      signOut: async () => {
        await held.promise;
        return signOut();
      },
    });
    await openAccountMenu();
    const item = page.getByRole("menuitem", { name: "Sign out" });
    await expect.element(item).toBeVisible();
    const height = (item.element() as HTMLElement).offsetHeight;
    await item.click();
    await expect.element(item).toHaveAttribute("aria-busy", "true");
    await expect.element(item).toHaveAttribute("aria-disabled", "true");
    expect(getComputedStyle(item.element()).opacity).toBe("1");
    expect((item.element() as HTMLElement).offsetHeight).toBe(height);
    const icons = [...item.element().querySelectorAll("svg")].filter(
      (icon) => getComputedStyle(icon).display !== "none",
    );
    expect(icons.map((icon) => icon.getAttribute("data-slot"))).toEqual(["menu-item-spinner"]);
    held.resolve();
    await expect.element(heading()).toHaveTextContent("Every list in one place");
    expect(await client.session()).toBeNull();
  });

  test("keeps the account menu, dialog and page within the screen with a long email", async () => {
    const address = "someone.with.a.rather.long.address@tastik.fabiofiorita.com";
    const client = open("/", {
      signedOut: true,
      onboardingLeftAt: {
        step: "save_list",
        answers: {
          lists_most: ["packing"],
          shares_with: ["just_me"],
          gets_in_way: [],
          found_us: ["google"],
        },
      },
    });
    await expect.element(heading()).toHaveTextContent("Save your list");
    await email().fill(address);
    await password().fill("correct horse battery");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect.element(heading()).toHaveTextContent("Check your email");
    expect(document.documentElement.scrollWidth).toBe(width);
    await client.openLink(client.lastEmail(address, "verify_email")!.link);
    await page.getByRole("button", { name: "I've confirmed" }).click();
    await expect.element(heading()).toHaveTextContent("Your lists");
    await openAccountMenu();
    const trigger = page.getByRole("button", { name: `Your account: ${address}` }).element();
    const sidebar = trigger.closest<HTMLElement>("[data-sidebar=sidebar]");
    expect(trigger.getBoundingClientRect().right).toBeLessThanOrEqual(
      sidebar?.getBoundingClientRect().right ?? width,
    );
    await page.getByRole("menuitem", { name: "Account" }).click();
    await expect
      .element(page.getByRole("dialog", { name: "Account" }).getByText(address, { exact: true }))
      .toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
    await state.router.router.navigate({ to: "/account" });
    await expect.element(page.getByRole("main").getByText(address, { exact: true })).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("speaks Portuguese", async () => {
    open("/sign-in", { signedOut: true, locale: "pt-BR" });
    await expect.element(heading()).toHaveTextContent("Entrar");
    await page.getByRole("textbox", { name: "E-mail" }).fill("you@example.com");
    await page.getByLabelText("Senha").fill("errada-errada");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Esse e-mail e essa senha não combinam.");
    await page.getByLabelText("Senha").fill(localPassword);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect.element(heading()).toHaveTextContent("Suas listas");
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

  test("keeps each provider's logo beside its label, centred, with the button's gap", async () => {
    open("/lists/kitchen", { signedOut: true });
    for (const name of ["Continue with Apple", "Continue with Google"]) {
      await expect.element(page.getByRole("button", { name })).toBeVisible();
      const button = page.getByRole("button", { name }).element();
      const logo = button.querySelector("svg")?.getBoundingClientRect();
      const texts = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
      let label = texts.nextNode();
      while (label && label.textContent !== name) label = texts.nextNode();
      if (!logo || !label) throw new Error(`${name} has no logo or label`);
      const words = document.createRange();
      words.selectNodeContents(label);
      const text = words.getBoundingClientRect();
      expect(text.left - logo.right).toBeCloseTo(6, 0);
      expect(
        Math.abs(text.top + text.height / 2 - (logo.top + logo.height / 2)),
      ).toBeLessThanOrEqual(1);
    }
  });

  test.each([
    ["Continue with Apple", "apple"],
    ["Continue with Google", "google"],
  ] as const)(
    "%s opens the provider and comes back to the list that was asked for",
    async (label, provider) => {
      let asked: SocialSignInLink[] = [];
      open("/lists/kitchen", {
        signedOut: true,
        before: (client) => (asked = recordLinks(client)),
      });
      await page.getByRole("button", { name: label }).click();
      await expect.poll(() => state.left).toHaveLength(1);
      expect(new URL(state.left[0] ?? "").pathname).toBe(`/local-sign-in/${provider}`);
      expect(asked).toEqual([
        {
          provider,
          returnTo: `${import.meta.env.BASE_URL}lists/kitchen`,
          returnOnFailure: `${import.meta.env.BASE_URL}sign-in?next=%2Flists%2Fkitchen`,
        },
      ]);
    },
  );

  test("puts Apple and Google above the email form, in Portuguese", async () => {
    open("/sign-in", { signedOut: true, locale: "pt-BR" });
    const apple = page.getByRole("button", { name: "Continuar com a Apple" });
    await expect.element(apple).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Continuar com o Google" }))
      .toBeVisible();
    expect(
      apple.element().compareDocumentPosition(page.getByLabelText("E-mail").element()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  function browserOnTheMac() {
    const started: string[] = [];
    let settle: (outcome: BrowserSignInOutcome) => void = () => undefined;
    const signIn: BrowserSignIn = {
      start: (provider) => {
        started.push(provider);
        return new Promise((resolve) => (settle = resolve));
      },
      cancel: () => settle("cancelled"),
    };
    return { signIn, started, finish: (outcome: BrowserSignInOutcome) => settle(outcome) };
  }

  test("the Mac app signs in through the person's browser, then opens the list that was asked for", async () => {
    const browser = browserOnTheMac();
    open("/lists/kitchen", { signedOut: true, desktop: true, signInInBrowser: browser.signIn });
    await page.getByRole("button", { name: "Continue with Apple" }).click();
    await expect.element(page.getByRole("status")).toHaveTextContent("Continue in your browser.");
    expect(browser.started).toEqual(["apple"]);
    expect(state.left).toEqual([]);
    browser.finish("signed_in");
    await expect.poll(() => state.left).toEqual([`${import.meta.env.BASE_URL}lists/kitchen`]);
  });

  test("on the Mac, Cancel and a sign-in that didn't finish both bring the buttons back, in Portuguese", async () => {
    const browser = browserOnTheMac();
    open("/sign-in", {
      signedOut: true,
      desktop: true,
      signInInBrowser: browser.signIn,
      locale: "pt-BR",
    });
    const google = page.getByRole("button", { name: "Continuar com o Google" });
    await google.click();
    await expect.element(page.getByRole("status")).toHaveTextContent("Continue no seu navegador.");
    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect.element(google).toBeEnabled();
    await google.click();
    browser.finish("failed");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Não deu para entrar. Tente de novo.");
    expect(state.left).toEqual([]);
  });

  test("a desktop build with no server keeps to email and password", async () => {
    open("/sign-in", { signedOut: true, desktop: true });
    await expect.element(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
    expect(page.getByRole("button", { name: /Continue with/ }).elements()).toHaveLength(0);
  });
});
