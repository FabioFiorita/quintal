import type { createLocalTastikClient } from "@tastik/client/local";
import type { AssistantScope } from "@tastik/contracts";
import { onlineManager } from "@tanstack/react-query";
import { Linking } from "react-native";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const callback = "https://assistant.example/callback";
const now = () => "2026-12-05T12:00:00.000Z";

async function connect(
  client: ReturnType<typeof createLocalTastikClient>,
  clientName: string | null,
  scope: AssistantScope,
) {
  const clientId = client.registerAssistant({ clientName, redirectUri: callback });
  await client.approveOAuthConsent(
    {
      response_type: "code",
      client_id: clientId,
      redirect_uri: callback,
      code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
      code_challenge_method: "S256",
    },
    scope,
  );
}

describe("Tastik's account route", () => {
  const { show } = useTestScreen();

  afterEach(() => {
    onlineManager.setOnline(true);
  });

  test("offers Manage subscription and warns that an App Store subscription keeps renewing", async () => {
    const openURL = vi.spyOn(Linking, "openURL");
    const { client } = await show(<AccountRoute />, { subscribedThrough: "app_store" });
    await page.getByRole("button", { name: "Delete account" }).click();
    const asked = page.getByRole("alertdialog", { name: "Delete your account?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        "Tastik deletes you@example.com and every list in it. This can't be undone. Your subscription keeps renewing until you cancel it.",
      );
    await asked.getByRole("button", { name: "Manage subscription" }).click();
    expect(openURL).toHaveBeenCalledWith("https://apps.apple.com/account/subscriptions");
    expect(await client.session()).not.toBeNull();
    await page.getByRole("button", { name: "Manage subscription" }).click();
    expect(openURL).toHaveBeenCalledTimes(2);
  });

  test("says deleting cancels a web subscription, without offering to manage it first", async () => {
    await show(<AccountRoute />, { subscribedThrough: "web", locale: "pt-BR" });
    await page.getByRole("button", { name: "Apagar conta" }).click();
    const asked = page.getByRole("alertdialog", { name: "Apagar sua conta?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        "O Tastik apaga a conta you@example.com e todas as listas dela. Não dá para desfazer. Apagar a conta também cancela sua assinatura.",
      );
    expect(
      asked
        .getByRole("button")
        .elements()
        .map((button) => button.textContent),
    ).toEqual(["Cancelar", "Apagar conta"]);
  });

  test("names you from Account, and shows the name in the row", async () => {
    const { client } = await show(<AccountRoute />);
    await page.getByRole("button", { name: "Add your name" }).click();
    await page.getByRole("textbox", { name: "Name" }).fill("Bea");
    await page.getByRole("button", { name: "Save name" }).click();
    await expect
      .element(page.getByRole("button", { name: "Change name" }))
      .toHaveAttribute("aria-valuetext", "Bea");
    expect((await client.session())?.account.name).toBe("Bea");
  });

  test("lists connected assistants, and Disconnect revokes one after confirming, on a lapsed subscription", async () => {
    const { client, analytics } = await show(<AccountRoute />, {
      subscribed: false,
      now,
      before: async (local) => {
        await connect(local, "Claude", "read");
        await connect(local, "Cursor", "read write");
      },
    });
    await expect.element(page.getByText("Connected assistants")).toBeVisible();
    await expect.element(page.getByText("Read and change", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Read only", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Connected on December 5, 2026").first()).toBeVisible();
    await page.getByRole("button", { name: "Disconnect Claude" }).click();
    const asked = page.getByRole("alertdialog", { name: "Disconnect Claude?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        "It can't read or change your lists anymore. You can connect it again from the assistant.",
      );
    await asked.getByRole("button", { name: "Disconnect" }).click();
    await expect.element(page.getByText("Claude", { exact: true })).not.toBeInTheDocument();
    await expect.element(page.getByText("Cursor", { exact: true })).toBeVisible();
    expect((await client.listAssistants()).map((assistant) => assistant.clientName)).toEqual([
      "Cursor",
    ]);
    expect(analytics.read().at(-1)).toEqual({ event: "assistant_disconnected", properties: {} });
  });

  test("keeps the assistant when the confirmation is cancelled", async () => {
    const { client } = await show(<AccountRoute />, {
      before: (local) => connect(local, "Claude", "read"),
    });
    await page.getByRole("button", { name: "Disconnect Claude" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
    expect(await client.listAssistants()).toHaveLength(1);
  });

  test("says when there are none, and when they didn't load", async () => {
    await show(<AccountRoute />, {
      before: async (local) => local.failNext("listAssistants", new Error("The network dropped.")),
    });
    await expect.element(page.getByText("Your assistants didn't load.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(page.getByText("No connected assistants")).toBeVisible();
  });

  test("speaks Portuguese", async () => {
    const { client } = await show(<AccountRoute />, {
      locale: "pt-BR",
      now,
      before: (local) => connect(local, null, "read write"),
    });
    await expect.element(page.getByText("Assistentes conectados")).toBeVisible();
    await expect.element(page.getByText("Assistente sem nome", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Conectado em 5 de dezembro de 2026")).toBeVisible();
    await page.getByRole("button", { name: "Desconectar Assistente sem nome" }).click();
    await page
      .getByRole("alertdialog", { name: "Desconectar Assistente sem nome?" })
      .getByRole("button", { name: "Desconectar" })
      .click();
    await expect.element(page.getByText("Nenhum assistente conectado")).toBeVisible();
    expect(await client.listAssistants()).toEqual([]);
  });

  test("offline, says disconnecting needs a connection and keeps the assistant", async () => {
    const { client } = await show(<AccountRoute />, {
      before: (local) => connect(local, "Claude", "read"),
    });
    await expect.element(page.getByText("Claude", { exact: true })).toBeVisible();
    onlineManager.setOnline(false);
    await page.getByRole("button", { name: "Disconnect Claude" }).click();
    await page
      .getByRole("alertdialog", { name: "Disconnect Claude?" })
      .getByRole("button", { name: "Disconnect" })
      .click();
    await expect.element(page.getByText("This change needs a connection.")).toBeVisible();
    expect(await client.listAssistants()).toHaveLength(1);
  });

  test.each([
    {
      locale: "en",
      headings: ["Help and feedback", "Legal"],
      rows: {
        "Rate Tastik": "https://apps.apple.com/app/id6459197048?action=write-review",
        Support: "https://tastik.fabiofiorita.com/support",
        Privacy: "https://tastik.fabiofiorita.com/privacy",
        Terms: "https://tastik.fabiofiorita.com/terms",
      },
    },
    {
      locale: "pt-BR",
      headings: ["Ajuda e opinião", "Informações legais"],
      rows: {
        "Avaliar o Tastik": "https://apps.apple.com/app/id6459197048?action=write-review",
        Suporte: "https://tastik.fabiofiorita.com/pt-BR/support",
        Privacidade: "https://tastik.fabiofiorita.com/pt-BR/privacy",
        Termos: "https://tastik.fabiofiorita.com/pt-BR/terms",
      },
    },
  ] as const)(
    "SET-1 and SET-2: Rate Tastik, Support, Privacy and Terms open their pages ($locale)",
    async ({ locale, headings, rows }) => {
      const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
      await show(<AccountRoute />, { locale });
      for (const heading of headings) {
        await expect.element(page.getByRole("heading", { name: heading })).toBeVisible();
      }
      for (const [label, url] of Object.entries(rows)) {
        await page.getByRole("button", { name: label, exact: true }).click();
        expect(openURL).toHaveBeenLastCalledWith(url);
      }
      expect(openURL).toHaveBeenCalledTimes(4);
      openURL.mockRestore();
    },
  );
});
