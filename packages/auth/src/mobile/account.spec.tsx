import { Linking, Pressable, Text } from "react-native";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { localAuthenticatorCode, localPassword } from "../client/adapters/local.ts";
import { useAccountTestScreen } from "./testing/screen.tsx";

describe("account on the phone", () => {
  const { showAccount } = useAccountTestScreen();

  function alert(title: string) {
    return page.getByRole("alertdialog", { name: title });
  }

  test("signs out after asking, and keeps the account", async () => {
    const { client } = await showAccount();
    await expect.element(page.getByText("you@example.com", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Your email is confirmed.")).toBeVisible();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    const asked = alert("Sign out of you@example.com?");
    await expect.element(asked.getByText("Your things stay in your account.")).toBeVisible();
    await asked.getByRole("button", { name: "Cancel" }).click();
    expect(await client.session()).not.toBeNull();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await alert("Sign out of you@example.com?").getByRole("button", { name: "Sign out" }).click();
    await expect.poll(() => client.session()).toBeNull();
  });

  test("signs out on every device", async () => {
    const { client } = await showAccount();
    await page.getByRole("button", { name: "Sign out everywhere" }).click();
    const asked = alert("Sign out on every device?");
    await expect
      .element(asked.getByText("Example signs you@example.com out here and on every other device."))
      .toBeVisible();
    await asked.getByRole("button", { name: "Sign out everywhere" }).click();
    await expect.poll(() => client.session()).toBeNull();
  });

  test("warns with the product's notice before deleting, and offers its alternative", async () => {
    const instead = vi.fn();
    const { client } = await showAccount({
      deleteNotice: "Your subscription keeps renewing until you cancel it.",
      deleteAlternative: { label: "Manage subscription", onPress: instead },
    });
    await page.getByRole("button", { name: "Delete account" }).click();
    const asked = alert("Delete your account?");
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        "Example deletes you@example.com. This can't be undone. Your subscription keeps renewing until you cancel it.",
      );
    await asked.getByRole("button", { name: "Manage subscription" }).click();
    expect(instead).toHaveBeenCalledOnce();
    expect(await client.session()).not.toBeNull();
    await page.getByRole("button", { name: "Delete account" }).click();
    await alert("Delete your account?").getByRole("button", { name: "Delete account" }).click();
    await expect.poll(() => client.session()).toBeNull();
    await expect(
      client.signIn({ email: "you@example.com", password: localPassword }),
    ).rejects.toThrow();
  });

  test("shows the product's own section", async () => {
    const opened = vi.fn();
    await showAccount({
      section: (
        <Pressable accessibilityRole="button" onPress={opened}>
          <Text>Manage subscription</Text>
        </Pressable>
      ),
    });
    await page.getByRole("button", { name: "Manage subscription" }).click();
    expect(opened).toHaveBeenCalledOnce();
  });

  test("sends the confirmation link again for an unconfirmed email", async () => {
    await showAccount({
      before: (client) =>
        client.signUp({ email: "new@example.com", password: localPassword }).then(() => {}),
    });
    await expect
      .element(page.getByText("Confirm your email with the link Example sent you."))
      .toBeVisible();
    await page.getByRole("button", { name: "Send the link again" }).click();
    await expect.element(page.getByText("A new link is on its way.")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Send the link again" })).toBeDisabled();
  });

  test("turns two-step sign-in on and off with the password", async () => {
    const openURL = vi.spyOn(Linking, "openURL");
    const { client } = await showAccount();
    await expect.element(page.getByText("It's off.")).toBeVisible();
    await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
    await page.getByLabelText("Your password").fill("not the password");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("That password isn't right.");
    await page.getByLabelText("Your password").fill(localPassword);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect.element(page.getByText(/^Or type this key: \S+$/)).toBeVisible();
    await page.getByRole("button", { name: "Open in authenticator app" }).click();
    expect(openURL).toHaveBeenCalledWith(expect.stringMatching(/^otpauth:\/\//));
    await page.getByRole("textbox", { name: "Code" }).fill("000000");
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That code isn't right. Check the app and try again.");
    await page.getByRole("textbox", { name: "Code" }).fill(localAuthenticatorCode);
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect.element(page.getByText("Save your backup codes")).toBeVisible();
    await expect.element(page.getByText(/local-backup-1/)).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();
    await expect.element(page.getByText("It's on.")).toBeVisible();
    expect((await client.session())?.account.twoFactorEnabled).toBe(true);

    await page.getByRole("button", { name: "Turn off two-step sign-in" }).click();
    await page.getByLabelText("Your password").fill(localPassword);
    await page.getByRole("button", { name: "Turn off two-step sign-in" }).click();
    await expect.element(page.getByText("It's off.")).toBeVisible();
    expect((await client.session())?.account.twoFactorEnabled).toBe(false);
  });

  test("shows the account and two-step sign-in in Portuguese", async () => {
    await showAccount({ locale: "pt-BR" });
    await expect.element(page.getByText("Conectado como", { exact: true })).toBeVisible();
    await expect.element(page.getByRole("heading")).toHaveTextContent("Verificação em duas etapas");
    await page.getByRole("button", { name: "Ativar a verificação em duas etapas" }).click();
    await page.getByLabelText("Sua senha").fill("not the password");
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Essa senha não está certa.");
    await page.getByRole("button", { name: "Cancelar" }).click();
    await page.getByRole("button", { name: "Excluir conta" }).click();
    await expect
      .element(
        alert("Excluir sua conta?").getByText(
          "O Example exclui you@example.com. Não dá para desfazer.",
        ),
      )
      .toBeVisible();
  });
});
