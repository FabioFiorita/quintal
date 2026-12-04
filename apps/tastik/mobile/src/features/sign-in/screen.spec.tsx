import { localPassword } from "@quintal/auth/client/local";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import SignInRoute from "../../app/sign-in.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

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
    await expect.poll(() => analytics.read().map(({ event }) => event)).toEqual(["signed_in"]);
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
});
