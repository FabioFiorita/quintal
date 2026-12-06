import type { createLocalTastikClient } from "@tastik/client/local";
import type { AssistantScope } from "@tastik/contracts";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

type LocalClient = ReturnType<typeof createLocalTastikClient>;

const callback = "https://assistant.example/callback";
const now = () => "2026-12-05T12:00:00.000Z";

async function connect(client: LocalClient, clientName: string | null, scope: AssistantScope) {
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

describe.each([1280, 320])("connected assistants in Account at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const section = () => page.getByRole("list", { name: "Connected assistants" });

  afterEach(() => {
    onlineManager.setOnline(true);
  });

  async function openAccountWith(
    assistants: [string | null, AssistantScope][],
    options: Parameters<typeof open>[1] = {},
  ) {
    const client = open("/connect", { now, ...options });
    const portuguese = options.locale === "pt-BR";
    await expect
      .element(heading())
      .toHaveTextContent(portuguese ? "Conectar o Tastik" : "Connect Tastik");
    for (const [name, scope] of assistants) await connect(client, name, scope);
    await state.router.router.navigate({ to: "/account" });
    await expect.element(heading()).toHaveTextContent(portuguese ? "Conta" : "Account");
    await page.getByRole("tab", { name: portuguese ? "Assistentes" : "Assistants" }).click();
    return client;
  }

  test("lists each assistant with its access, and disconnecting one after confirming revokes it", async () => {
    const client = await openAccountWith([
      ["Claude", "read"],
      ["Cursor", "read write"],
    ]);
    const rows = section().getByRole("listitem");
    await expect
      .element(rows.nth(0))
      .toMatchTextContent("CursorRead and changeConnected on December 5, 2026");
    await expect
      .element(rows.nth(1))
      .toMatchTextContent("ClaudeRead onlyConnected on December 5, 2026");
    expect(document.documentElement.scrollWidth).toBe(width);

    await page.getByRole("button", { name: "Disconnect Claude" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect.element(dialog.getByText("Disconnect Claude?")).toBeVisible();
    await expect
      .element(
        dialog.getByText(
          "It can't read or change your lists anymore. You can connect it again from the assistant.",
        ),
      )
      .toBeVisible();
    await dialog.getByRole("button", { name: "Disconnect" }).click();

    await expect.element(page.getByText("Claude", { exact: true })).not.toBeInTheDocument();
    await expect.element(rows).toHaveLength(1);
    expect((await client.listAssistants()).map((assistant) => assistant.clientName)).toEqual([
      "Cursor",
    ]);
    expect(state.analytics.read().at(-1)).toEqual({
      event: "assistant_disconnected",
      properties: {},
    });
  });

  test("keeps the assistant when the confirmation is cancelled", async () => {
    const client = await openAccountWith([["Claude", "read"]]);
    await page.getByRole("button", { name: "Disconnect Claude" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    expect(await client.listAssistants()).toHaveLength(1);
  });

  test("disconnects on a lapsed subscription", async () => {
    const client = await openAccountWith([["Claude", "read write"]], { subscribed: false });
    await page.getByRole("button", { name: "Disconnect Claude" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Disconnect" }).click();
    await expect.element(page.getByText("No connected assistants")).toBeVisible();
    expect(await client.listAssistants()).toEqual([]);
  });

  test("says when disconnecting didn't work, and keeps the assistant", async () => {
    const client = await openAccountWith([["Claude", "read"]]);
    client.failNext("disconnectAssistant", new Error("The network dropped."));
    await page.getByRole("button", { name: "Disconnect Claude" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Disconnect" }).click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("That didn't save. Try again.");
    await expect.element(section().getByText("Claude", { exact: true })).toBeVisible();
    expect(await client.listAssistants()).toHaveLength(1);
  });

  test("says when there are none, and when they didn't load", async () => {
    open("/account", {
      before: (client) => client.failNext("listAssistants", new Error("The network dropped.")),
    });
    await page.getByRole("tab", { name: "Assistants" }).click();
    await expect.element(page.getByText("Your assistants didn't load.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(page.getByText("No connected assistants")).toBeVisible();
  });

  test.each([
    {
      locale: "en",
      copy: "Copy",
      copied: "Copied",
      guide: "How to connect",
      guidePage: "https://tastik.fabiofiorita.com/assistants",
    },
    {
      locale: "pt-BR",
      copy: "Copiar",
      copied: "Copiado",
      guide: "Como conectar",
      guidePage: "https://tastik.fabiofiorita.com/pt-BR/assistants",
    },
  ] as const)(
    "in $locale, shows the address to add to an assistant, copies it and links the guide",
    async ({ locale, ...words }) => {
      const copied = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
      await openAccountWith([], { locale });
      await expect.element(page.getByText("http://tastik.local/api/mcp")).toBeVisible();
      const copy = page.getByRole("button", { name: words.copy, exact: true });
      await expect.element(copy).toBeVisible();
      const button = copy.element();
      const before = button.getBoundingClientRect().width;
      await copy.click();
      await expect
        .element(page.getByRole("button", { name: words.copied, exact: true }))
        .toBeVisible();
      expect(copied).toHaveBeenCalledWith("http://tastik.local/api/mcp");
      expect(button.getBoundingClientRect().width).toBe(before);
      await expect
        .element(page.getByRole("link", { name: words.guide, exact: true }))
        .toHaveAttribute("href", words.guidePage);
      expect(document.documentElement.scrollWidth).toBe(width);
      copied.mockRestore();
    },
  );

  test("speaks Portuguese", async () => {
    await openAccountWith([[null, "read write"]], { locale: "pt-BR" });
    const row = page.getByRole("list", { name: "Assistentes conectados" }).getByRole("listitem");
    await expect
      .element(row)
      .toMatchTextContent("Assistente sem nomeLer e alterarConectado em 5 de dezembro de 2026");
    await page.getByRole("button", { name: "Desconectar Assistente sem nome" }).click();
    await expect
      .element(page.getByRole("alertdialog").getByText("Desconectar Assistente sem nome?"))
      .toBeVisible();
  });

  test("keeps a very long assistant name inside the page", async () => {
    const name = "Assistant".repeat(22);
    await openAccountWith([[name, "read"]]);
    await expect.element(section().getByText(name, { exact: true })).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("offline, says disconnecting needs a connection and keeps the assistant", async () => {
    const client = await openAccountWith([["Claude", "read"]]);
    onlineManager.setOnline(false);
    await page.getByRole("button", { name: "Disconnect Claude" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Disconnect" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("This change needs a connection.");
    await expect.element(section().getByText("Claude", { exact: true })).toBeVisible();
    expect(await client.listAssistants()).toHaveLength(1);
  });
});
