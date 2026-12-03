import { TastikApiError } from "@tastik/client";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe.each([1280, 320])("signing in at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const email = () => page.getByRole("textbox", { name: "Email" });
  const code = () => page.getByRole("textbox", { name: "Code" });
  const sendCode = () => page.getByRole("button", { name: "Email me a code" });
  const signIn = () => page.getByRole("button", { name: "Sign in", exact: true });

  test("asks for a code by email, then opens the list that was asked for", async () => {
    const client = open("/lists/kitchen", { signedOut: true });
    await expect.element(heading()).toHaveTextContent("Sign in");
    await email().fill("ana@example.com");
    await sendCode().click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent(
        "A 6-digit code is on its way to ana@example.com. It works for 5 minutes.",
      );
    await code().fill(client.lastCode("ana@example.com") ?? "");
    await signIn().click();
    await expect.element(page.getByRole("link", { name: "Account", exact: true })).toBeVisible();
    expect((await client.session())?.account.email).toBe("ana@example.com");
    expect(state.router.router.state.location.pathname).toBe("/lists/kitchen");
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("lands on the lists after signing in from the start", async () => {
    const client = open("/", { signedOut: true });
    await email().fill("ana@example.com");
    await sendCode().click();
    await code().fill(client.lastCode("ana@example.com") ?? "");
    await signIn().click();
    await expect.element(heading()).toHaveTextContent("Your lists");
    expect(state.analytics.read()).toEqual([
      { event: "screen_viewed", properties: { screen: "sign_in", locale: "en" } },
      { event: "screen_viewed", properties: { screen: "lists", locale: "en" } },
    ]);
  });

  test("says when the email or the code isn't right", async () => {
    const client = open("/", { signedOut: true });
    await email().fill("ana@");
    await sendCode().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That email address doesn't look right.");
    await email().fill("ana@example.com");
    await sendCode().click();
    const right = client.lastCode("ana@example.com") ?? "";
    await code().fill(right === "000000" ? "111111" : "000000");
    await signIn().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That code isn't right. Check the email and try again.");
  });

  test("words each refusal the server can send", async () => {
    const client = open("/", { signedOut: true });
    client.failNext("sendSignInCode", new TastikApiError(429, { error: "too_many_requests" }));
    await email().fill("ana@example.com");
    await sendCode().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Too many codes asked for at once. Wait a minute and try again.");
    await sendCode().click();
    client.failNext("signIn", new TastikApiError(400, { error: "code_expired" }));
    await code().fill("123456");
    await signIn().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That code has expired. Send a new one.");
    client.failNext("signIn", new TastikApiError(403, { error: "too_many_attempts" }));
    await signIn().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Too many wrong tries for that code. Send a new one.");
    client.failNext("signIn", new Error("Offline"));
    await signIn().click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("That didn't work. Try again.");
  });

  test("sends a new code, or starts over with another email", async () => {
    const client = open("/", { signedOut: true });
    await email().fill("ana@example.com");
    await sendCode().click();
    const first = client.lastCode("ana@example.com");
    await page.getByRole("button", { name: "Send a new code" }).click();
    await expect.element(page.getByRole("status")).toHaveTextContent("A new code is on its way.");
    expect(client.lastCode("ana@example.com")).not.toBe(first);
    await page.getByRole("button", { name: "Use a different email" }).click();
    await expect.element(email()).toBeVisible();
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

  test("signs out from the header", async () => {
    const client = open("/");
    await expect.element(heading()).toHaveTextContent("Your lists");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect.element(heading()).toHaveTextContent("Sign in");
    expect(await client.session()).toBeNull();
    await expect.element(page.getByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
  });

  test("keeps the header and the account page within the screen with a long email", async () => {
    const address = "someone.with.a.rather.long.address@tastik.fabiofiorita.com";
    const client = open("/", { signedOut: true });
    await email().fill(address);
    await sendCode().click();
    await code().fill(client.lastCode(address) ?? "");
    await signIn().click();
    const signOut = page.getByRole("button", { name: "Sign out" });
    await expect.element(signOut).toBeVisible();
    const home = page.getByRole("link", { name: "Tastik, your lists" }).element();
    expect(Math.ceil(home.getBoundingClientRect().width)).toBeGreaterThanOrEqual(home.scrollWidth);
    expect(home.querySelector("img")?.getBoundingClientRect().width).toBe(32);
    expect(signOut.element().getBoundingClientRect().height).toBeLessThanOrEqual(48);
    expect(document.documentElement.scrollWidth).toBe(width);
    await page.getByRole("link", { name: "Account", exact: true }).click();
    await expect.element(page.getByRole("main").getByText(`Signed in as ${address}`)).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("speaks Portuguese", async () => {
    const client = open("/", { signedOut: true, locale: "pt-BR" });
    await expect.element(heading()).toHaveTextContent("Entrar");
    await page.getByRole("textbox", { name: "E-mail" }).fill("ana@example.com");
    await page.getByRole("button", { name: "Enviar código" }).click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent(
        "Um código de 6 dígitos está a caminho de ana@example.com. Ele vale por 5 minutos.",
      );
    await page
      .getByRole("textbox", { name: "Código" })
      .fill(client.lastCode("ana@example.com") ?? "");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect.element(heading()).toHaveTextContent("Suas listas");
  });
});
