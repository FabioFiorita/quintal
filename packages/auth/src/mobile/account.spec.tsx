import { Linking, Pressable, Text } from "react-native";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { localAuthenticatorCode, localPassword } from "../client/adapters/local.ts";
import { useAccountTestScreen } from "./testing/screen.tsx";

describe("account on the phone", () => {
  const { showAccount, showTwoStep } = useAccountTestScreen();

  function alert(title: string) {
    return page.getByRole("alertdialog", { name: title });
  }

  test("signs out after asking, and keeps the account", async () => {
    const { client } = await showAccount();
    await expect.element(page.getByText("you@example.com", { exact: true })).toBeVisible();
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
    await page.getByRole("button", { name: "Delete for good" }).click();
    await expect.poll(() => client.session()).toBeNull();
    await expect(
      client.signIn({ email: "you@example.com", password: localPassword }),
    ).rejects.toThrow();
  });

  test("ACC-6: deleting asks twice, and the second time says what goes and offers to keep the account first", async () => {
    const { client } = await showAccount();
    await page.getByRole("button", { name: "Delete account" }).click();
    await alert("Delete your account?").getByRole("button", { name: "Delete account" }).click();
    await expect
      .element(page.getByRole("heading", { name: "Delete everything for good?" }))
      .toBeVisible();
    await expect
      .element(
        page.getByText("Everything in you@example.com will be gone. Example can't bring it back."),
      )
      .toBeVisible();
    expect(
      page
        .getByRole("button")
        .elements()
        .map((button) => button.textContent),
    ).toEqual(["Keep my account", "Delete for good"]);
    expect(await client.session()).not.toBeNull();

    await page.getByRole("button", { name: "Keep my account" }).click();
    await expect.element(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
    expect(await client.session()).not.toBeNull();

    await page.getByRole("button", { name: "Delete account" }).click();
    await alert("Delete your account?").getByRole("button", { name: "Delete account" }).click();
    await page.getByRole("button", { name: "Delete for good" }).click();
    await expect.poll(() => client.session()).toBeNull();
  });

  test("ACC-6: asks twice in Portuguese", async () => {
    await showAccount({ locale: "pt-BR" });
    await page.getByRole("button", { name: "Excluir conta" }).click();
    await alert("Excluir sua conta?").getByRole("button", { name: "Excluir conta" }).click();
    await expect.element(page.getByRole("heading", { name: "Excluir tudo de vez?" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Manter minha conta" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Excluir de vez" })).toBeVisible();
  });

  test("places the product's rows with the account, before Security, and after it", async () => {
    const opened = vi.fn();
    const productRow = (name: string) => (
      <Pressable accessibilityRole="button" onPress={() => opened(name)}>
        <Text>{name}</Text>
      </Pressable>
    );
    await showAccount({
      profile: productRow("Your name"),
      settings: productRow("Manage subscription"),
      help: productRow("Support"),
    });
    await expect.element(page.getByText("you@example.com", { exact: true })).toBeVisible();
    const order = [
      page.getByText("you@example.com", { exact: true }),
      page.getByRole("button", { name: "Your name" }),
      page.getByRole("button", { name: "Manage subscription" }),
      page.getByRole("heading", { name: "Security" }),
      page.getByRole("button", { name: "Support" }),
      page.getByRole("button", { name: "Sign out", exact: true }),
      page.getByRole("button", { name: "Delete account" }),
    ].map((locator) => locator.element());
    for (const [index, element] of order.slice(1).entries()) {
      expect(
        order[index]!.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    await page.getByRole("button", { name: "Manage subscription" }).click();
    expect(opened).toHaveBeenCalledWith("Manage subscription");
  });

  test("opens two-step sign-in from its row, which says whether it's on", async () => {
    const { twoStepOpened } = await showAccount();
    const twoStep = page.getByRole("button", { name: "Two-step sign-in", exact: true });
    await expect.element(twoStep).toHaveAttribute("aria-valuetext", "Off");
    await twoStep.click();
    expect(twoStepOpened).toEqual(["two-step"]);
  });

  test("turns two-step sign-in on and off with the password", async () => {
    const openURL = vi.spyOn(Linking, "openURL");
    const { client, done, showAgain } = await showTwoStep();
    await expect.element(page.getByRole("heading")).toHaveTextContent("Two-step sign-in");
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
    expect(done).toEqual([]);
    await page.getByRole("button", { name: "Done" }).click();
    expect(done).toEqual(["done"]);
    expect((await client.session())?.account.twoFactorEnabled).toBe(true);

    showAgain();
    await expect.element(page.getByText("It's on.")).toBeVisible();
    await page.getByRole("button", { name: "Turn off two-step sign-in" }).click();
    await page.getByLabelText("Your password").fill(localPassword);
    await page.getByRole("button", { name: "Turn off two-step sign-in" }).click();
    await expect.poll(() => done).toEqual(["done", "done"]);
    expect((await client.session())?.account.twoFactorEnabled).toBe(false);
  });

  test("leaving two-step sign-in partway leaves it off and starts over next time", async () => {
    const { client, showAgain } = await showTwoStep();
    await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
    await page.getByLabelText("Your password").fill(localPassword);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect.element(page.getByText(/^Or type this key: \S+$/)).toBeVisible();
    showAgain();
    expect((await client.session())?.account.twoFactorEnabled).toBe(false);
    await expect.element(page.getByText("It's off.")).toBeVisible();
  });

  test("shows the account and two-step sign-in in Portuguese", async () => {
    await showAccount({ locale: "pt-BR" });
    await expect.element(page.getByText("Conectado como", { exact: true })).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "Segurança" })).toBeVisible();
    const twoStep = page.getByRole("button", { name: "Verificação em duas etapas", exact: true });
    await expect.element(twoStep).toHaveAttribute("aria-valuetext", "Desativada");
    await page.getByRole("button", { name: "Excluir conta" }).click();
    await expect
      .element(
        alert("Excluir sua conta?").getByText(
          "O Example exclui you@example.com. Não dá para desfazer.",
        ),
      )
      .toBeVisible();
  });

  test("turns on two-step sign-in in Portuguese", async () => {
    await showTwoStep({ locale: "pt-BR" });
    await expect.element(page.getByRole("heading")).toHaveTextContent("Verificação em duas etapas");
    await page.getByRole("button", { name: "Ativar a verificação em duas etapas" }).click();
    await page.getByLabelText("Sua senha").fill("not the password");
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Essa senha não está certa.");
  });
});
