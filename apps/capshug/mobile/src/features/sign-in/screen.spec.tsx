import { localPassword } from "@quintal/auth/client/local";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import SignInRoute from "../../app/sign-in.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

describe("Capshug's sign-in route", () => {
  const { show } = useTestScreen();

  test("speaks Capshug's words and records the sign-in", async () => {
    const { client, analytics } = await show(<SignInRoute />, { signedIn: false });
    await expect.element(page.getByText("New to Capshug? Create an account")).toBeVisible();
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

  test("creates an account in Portuguese and says a taken email under the field", async () => {
    await show(<SignInRoute />, { signedIn: false, locale: "pt-BR" });
    await page.getByRole("link", { name: "Ainda não usa o Capshug? Crie uma conta" }).click();
    await page.getByRole("textbox", { name: "E-mail" }).fill("you@example.com");
    await page.getByLabelText("Senha").fill("correct horse battery");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect
      .element(page.getByText("Já existe uma conta com esse e-mail. Entre com ela."))
      .toBeVisible();
  });

  test("sends a reset link in Capshug's words", async () => {
    const { client } = await show(<SignInRoute />, { signedIn: false });
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect
      .element(
        page.getByText(
          "If you@example.com has a Capshug account, a link is on its way. It works for 1 hour.",
        ),
      )
      .toBeVisible();
    expect(client.lastEmail("you@example.com", "reset_password")).toBeDefined();
  });
});
