import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import type { createLocalTastikClient } from "@tastik/client/local";
import type { AssistantScope } from "@tastik/contracts";
import { onlineManager } from "@tanstack/react-query";
import { Linking, Share } from "react-native";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AssistantsRoute from "../../app/account/assistants.tsx";
import HelpRoute from "../../app/account/help.tsx";
import AccountRoute from "../../app/account/index.tsx";
import SecurityRoute from "../../app/account/security.tsx";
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

describe("Tastik's Settings", () => {
  const { show } = useTestScreen();

  afterEach(() => {
    onlineManager.setOnline(true);
  });

  test("offers Manage subscription and warns that an App Store subscription keeps renewing", async () => {
    const openURL = vi.spyOn(Linking, "openURL");
    const { client } = await show(<SecurityRoute />, { subscribedThrough: "app_store" });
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
    await show(<AccountRoute />, { subscribedThrough: "app_store" });
    await page.getByRole("button", { name: "Manage subscription" }).click();
    expect(openURL).toHaveBeenCalledTimes(2);
  });

  test.each([
    {
      locale: "en",
      options: { subscribedPlan: "yearly", inFreeTrial: true },
      plan: "Yearly plan",
      date: "Your free week ends on January 4, 2027, and your plan starts then.",
      manage: "Manage subscription",
    },
    {
      locale: "en",
      options: { subscribedPlan: "monthly" },
      plan: "Monthly plan",
      date: "Your subscription renews on January 4, 2027.",
      manage: "Manage subscription",
    },
    {
      locale: "pt-BR",
      options: { subscribedPlan: "yearly", inFreeTrial: true },
      plan: "Plano anual",
      date: "Sua semana grátis termina em 4 de janeiro de 2027, e seu plano começa nesse dia.",
      manage: "Gerenciar assinatura",
    },
    {
      locale: "pt-BR",
      options: { subscribedPlan: "monthly" },
      plan: "Plano mensal",
      date: "Sua assinatura renova em 4 de janeiro de 2027.",
      manage: "Gerenciar assinatura",
    },
  ] as const)(
    "SET-1: shows $plan and $date above $manage ($locale)",
    async ({ locale, options, plan, date, manage }) => {
      await show(<AccountRoute />, {
        locale,
        subscribedUntil: "2027-01-04T15:00:00.000Z",
        ...options,
      });
      await expect.element(page.getByText(plan, { exact: true })).toBeVisible();
      await expect.element(page.getByText(date, { exact: true })).toBeVisible();
      await expect.element(page.getByRole("button", { name: manage })).toBeVisible();
    },
  );

  test("a subscription without an end date says so, in Portuguese", async () => {
    await show(<AccountRoute />, { locale: "pt-BR" });
    await expect
      .element(page.getByText("Sua assinatura não tem data para terminar."))
      .toBeVisible();
    await expect.element(page.getByRole("button", { name: "Gerenciar assinatura" })).toBeVisible();
  });

  test.each([
    { locale: "en", subscribe: "Subscribe", none: "You don't have a subscription." },
    { locale: "pt-BR", subscribe: "Assinar", none: "Você não tem uma assinatura." },
  ] as const)(
    "a lapsed account offers Subscribe, which opens the paywall ($locale)",
    async ({ locale, subscribe, none }) => {
      await show(<AccountRoute />, { subscribed: false, locale });
      const row = page.getByRole("button", { name: subscribe, exact: true });
      await expect.element(row.getByText(none)).toBeVisible();
      await row.click();
      expect(routerNavigations()).toEqual(["/subscribe"]);
    },
  );

  test("warns that automatic cancellation can fail before deleting a web subscriber’s account", async () => {
    await show(<SecurityRoute />, { subscribedThrough: "web", locale: "pt-BR" });
    await page.getByRole("button", { name: "Apagar conta" }).click();
    const asked = page.getByRole("alertdialog", { name: "Apagar sua conta?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        "O Tastik apaga a conta you@example.com e todas as listas dela. Não dá para desfazer. Cancele primeiro a assinatura feita pela web para evitar outra cobrança. O cancelamento automático pode falhar.",
      );
    expect(
      asked
        .getByRole("button")
        .elements()
        .map((button) => button.textContent),
    ).toEqual(["Cancelar", "Apagar conta"]);
  });

  test("ACC-11: opens Your name from Sign-in and security", async () => {
    await show(<SecurityRoute />);
    await page.getByRole("button", { name: "Add your name" }).click();
    expect(routerNavigations()).toEqual(["/account/name"]);
  });

  test("ACC-9: the top of Settings shows the name and email, and each row opens its view", async () => {
    await show(<AccountRoute />, { name: "Bea" });
    const person = page.getByRole("button", { name: "Bea", exact: true });
    await expect.element(person.getByText("you@example.com")).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "Preferences" })).toBeVisible();
    await expect.element(page.getByRole("switch", { name: "AI features" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
    expect(page.getByRole("button", { name: "Delete account" }).elements()).toEqual([]);
    await person.click();
    await page.getByRole("button", { name: "Assistants", exact: true }).click();
    await page.getByRole("button", { name: "Help", exact: true }).click();
    expect(routerNavigations()).toEqual([
      "/account/security",
      "/account/assistants",
      "/account/help",
    ]);
  });

  test("ACC-9: Sign-in and security shows the saved name, the ways to sign in and the account's actions", async () => {
    await show(<SecurityRoute />, { name: "Bea" });
    await expect
      .element(page.getByRole("button", { name: "Your name" }))
      .toHaveAttribute("aria-valuetext", "Bea");
    for (const name of ["Two-step sign-in", "Devices", "Delete account"]) {
      await expect.element(page.getByRole("button", { name, exact: true })).toBeVisible();
    }
    await expect.element(page.getByText("Ways to sign in")).toBeVisible();
  });

  test("Assistants on the top of Settings counts the connected ones", async () => {
    await show(<AccountRoute />, { before: (local) => connect(local, "Claude", "read") });
    await expect
      .element(page.getByRole("button", { name: "Assistants", exact: true }))
      .toHaveAttribute("aria-valuetext", "1");
  });

  test("opens Two-step sign-in from Sign-in and security", async () => {
    await show(<SecurityRoute />);
    await page.getByRole("button", { name: "Two-step sign-in", exact: true }).click();
    expect(routerNavigations()).toEqual(["/account/two-step"]);
  });

  test("lists connected assistants, and Disconnect revokes one after confirming, on a lapsed subscription", async () => {
    const { client, analytics } = await show(<AssistantsRoute />, {
      subscribed: false,
      now,
      before: async (local) => {
        await connect(local, "Claude", "read");
        await connect(local, "Cursor", "read write");
      },
    });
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
    const { client } = await show(<AssistantsRoute />, {
      before: (local) => connect(local, "Claude", "read"),
    });
    await page.getByRole("button", { name: "Disconnect Claude" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
    expect(await client.listAssistants()).toHaveLength(1);
  });

  test("says when there are none, and when they didn't load", async () => {
    await show(<AssistantsRoute />, {
      before: async (local) => local.failNext("listAssistants", new Error("The network dropped.")),
    });
    await expect.element(page.getByText("Your assistants didn't load.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(page.getByText("No connected assistants")).toBeVisible();
  });

  test.each([
    {
      locale: "en",
      empty: "No connected assistants",
      how: "Add this address as a connector in your AI assistant.",
      copy: "Copy connector address",
      copied: "Copied",
      guide: "How to connect",
      guidePage: "https://tastik.fabiofiorita.com/assistants",
    },
    {
      locale: "pt-BR",
      empty: "Nenhum assistente conectado",
      how: "Adicione este endereço como conector no seu assistente de IA.",
      copy: "Copiar endereço do conector",
      copied: "Copiado",
      guide: "Como conectar",
      guidePage: "https://tastik.fabiofiorita.com/pt-BR/assistants",
    },
  ] as const)(
    "with no assistants yet, copies the connector address and opens the guide ($locale)",
    async ({ locale, empty, how, copy, copied, guide, guidePage }) => {
      const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
      const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
      await show(<AssistantsRoute />, { locale });
      await expect.element(page.getByText(empty)).toBeVisible();
      await expect.element(page.getByText(how)).toBeVisible();
      const copyRow = page.getByRole("button", { name: copy });
      await expect.element(copyRow.getByText("http://tastik.local/api/mcp")).toBeVisible();
      await copyRow.click();
      expect(writeText).toHaveBeenCalledWith("http://tastik.local/api/mcp");
      await expect.element(page.getByRole("button", { name: copied, exact: true })).toBeVisible();
      await page.getByRole("button", { name: guide }).click();
      expect(openURL).toHaveBeenCalledWith(guidePage);
      writeText.mockRestore();
      openURL.mockRestore();
    },
  );

  test("speaks Portuguese", async () => {
    const { client } = await show(<AssistantsRoute />, {
      locale: "pt-BR",
      now,
      before: (local) => connect(local, null, "read write"),
    });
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
    const { client } = await show(<AssistantsRoute />, {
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
      rows: {
        "Rate Tastik": "https://apps.apple.com/app/id6459197048?action=write-review",
        "Contact support": "mailto:support@tastik.fabiofiorita.com",
        "Privacy Policy": "https://tastik.fabiofiorita.com/privacy",
        "Terms of Use": "https://tastik.fabiofiorita.com/terms",
      },
      share: "Share Tastik",
      message: "Tastik keeps my lists. Try it: https://apps.apple.com/app/id6459197048",
    },
    {
      locale: "pt-BR",
      rows: {
        "Avaliar o Tastik": "https://apps.apple.com/app/id6459197048?action=write-review",
        "Falar com o suporte": "mailto:support@tastik.fabiofiorita.com",
        "Política de Privacidade": "https://tastik.fabiofiorita.com/pt-BR/privacy",
        "Termos de Uso": "https://tastik.fabiofiorita.com/pt-BR/terms",
      },
      share: "Compartilhar o Tastik",
      message:
        "O Tastik guarda minhas listas. Experimente: https://apps.apple.com/app/id6459197048",
    },
  ] as const)(
    "SET-1, SET-2 and PLT-13: Help rates, writes to support, shares Tastik and opens the policies ($locale)",
    async ({ locale, rows, share, message }) => {
      const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
      const sharing = vi
        .spyOn(Share, "share")
        .mockResolvedValue({ action: "sharedAction", activityType: undefined });
      await show(<HelpRoute />, { locale });
      for (const [label, url] of Object.entries(rows)) {
        await page.getByRole("button", { name: label, exact: true }).click();
        expect(openURL).toHaveBeenLastCalledWith(url);
      }
      expect(openURL).toHaveBeenCalledTimes(4);
      await page.getByRole("button", { name: share, exact: true }).click();
      expect(sharing).toHaveBeenCalledWith({ message });
      openURL.mockRestore();
      sharing.mockRestore();
    },
  );

  test.each([
    {
      locale: "en",
      support: "Contact support",
      line: "No email app found. Write to support@tastik.fabiofiorita.com.",
    },
    {
      locale: "pt-BR",
      support: "Falar com o suporte",
      line: "Nenhum app de email encontrado. Escreva para support@tastik.fabiofiorita.com.",
    },
  ] as const)(
    "PLT-13: with no email app, Support says where to write ($locale)",
    async ({ locale, support, line }) => {
      const openURL = vi
        .spyOn(Linking, "openURL")
        .mockRejectedValue(new Error("No Activity found"));
      await show(<HelpRoute />, { locale });
      await page.getByRole("button", { name: support, exact: true }).click();
      await expect.element(page.getByRole("alertdialog", { name: line })).toBeVisible();
      openURL.mockRestore();
    },
  );
});
