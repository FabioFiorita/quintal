import { localPassword } from "@quintal/auth/client/local";
import type { createLocalTastikClient } from "@tastik/client/local";
import { onlineManager } from "@tanstack/react-query";
import { assistantConsentRoute, type AssistantScope } from "@tastik/contracts";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

type LocalClient = ReturnType<typeof createLocalTastikClient>;

const callback = "https://assistant.example/callback";

function consentAddress(
  client: LocalClient,
  {
    clientName = "Claude",
    scope = "read",
    state = "1e3",
    redirectUri = callback,
  }: { clientName?: string | null; scope?: string; state?: string; redirectUri?: string } = {},
) {
  const clientId = client.registerAssistant({ clientName, redirectUri });
  const request = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    code_challenge_method: "S256",
    scope,
    state,
  });
  return `${assistantConsentRoute}?${request}`;
}

describe.each([1280, 320])("connecting an assistant at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const allow = () => page.getByRole("button", { name: "Allow" });

  afterEach(() => {
    onlineManager.setOnline(true);
  });

  function answer() {
    expect(state.left).toHaveLength(1);
    return new URL(state.left[0]!);
  }

  test("asks for read only or read and change, starting from what the assistant asked for", async () => {
    open((client) => consentAddress(client, { scope: "read write" }));
    await expect.element(heading()).toHaveTextContent("Connect Tastik");
    await expect
      .element(page.getByText("Claude wants to use your Tastik lists.", { exact: true }))
      .toBeVisible();
    await expect
      .element(page.getByText("After you choose, you go back to assistant.example."))
      .toBeVisible();
    await expect.element(page.getByRole("radio", { name: "Read only" })).not.toBeChecked();
    await expect.element(page.getByRole("radio", { name: "Read and change" })).toBeChecked();
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test.each<[string, AssistantScope]>([
    ["Read only", "read"],
    ["Read and change", "read write"],
  ])("choosing %s and Allow connects the assistant with that access", async (label, scope) => {
    const client = open((local) =>
      consentAddress(local, { scope: scope === "read" ? "read write" : "read" }),
    );
    await page.getByText(label, { exact: true }).click();
    await expect.element(page.getByRole("radio", { name: label })).toBeChecked();
    await allow().click();
    await expect.poll(() => state.left).toHaveLength(1);
    expect(answer().searchParams.get("code")).toBeTruthy();
    expect(answer().searchParams.get("state")).toBe("1e3");
    expect(`${answer().origin}${answer().pathname}`).toBe(callback);
    expect(await client.listAssistants()).toEqual([
      expect.objectContaining({ clientName: "Claude", scope }),
    ]);
    expect(state.analytics.read().at(-1)).toEqual({
      event: "assistant_connected",
      properties: { scope },
    });
  });

  test("Cancel tells the assistant no and connects nothing", async () => {
    const client = open((local) => consentAddress(local));
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect.poll(() => state.left).toHaveLength(1);
    expect(answer().searchParams.get("error")).toBe("access_denied");
    expect(answer().searchParams.get("state")).toBe("1e3");
    expect(answer().searchParams.has("code")).toBe(false);
    expect(await client.listAssistants()).toEqual([]);
  });

  test("speaks Portuguese", async () => {
    open((client) => consentAddress(client, { clientName: null }), { locale: "pt-BR" });
    await expect.element(heading()).toHaveTextContent("Conectar o Tastik");
    await expect
      .element(page.getByText("Um assistente de IA quer usar suas listas do Tastik."))
      .toBeVisible();
    await expect.element(page.getByRole("radio", { name: "Somente leitura" })).toBeChecked();
    await expect.element(page.getByRole("radio", { name: "Ler e alterar" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Permitir" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Cancelar" })).toBeVisible();
  });

  test.each([
    ["is missing what OAuth needs", () => `${assistantConsentRoute}?client_id=someone`],
    [
      "names an assistant Tastik doesn't know",
      (client: LocalClient) =>
        consentAddress(client).replace(/client_id=[^&]+/, "client_id=someone-else"),
    ],
  ])("a request that %s says so plainly and leads back to the lists", async (_, address) => {
    open(address);
    await expect.element(heading()).toHaveTextContent("Connect Tastik");
    await expect
      .element(
        page.getByText(
          "This request to connect doesn't work anymore. Start again from your assistant.",
        ),
      )
      .toBeVisible();
    await expect.element(allow()).not.toBeInTheDocument();
    await page.getByRole("link", { name: "Back to your lists" }).click();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("says when the request didn't load, and tries again", async () => {
    open((client) => consentAddress(client), {
      before: (client) => client.failNext("oauthConsentDetails", new TypeError("Failed to fetch")),
    });
    await expect.element(page.getByText("This request didn't load.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(allow()).toBeVisible();
  });

  test("after signing in, comes back to the same request", async () => {
    const client = open((local) => consentAddress(local, { state: "1e3" }), {
      signedOut: true,
    });
    await expect.element(heading()).toHaveTextContent("Sign in");
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill(localPassword);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect.element(heading()).toHaveTextContent("Connect Tastik");
    await allow().click();
    await expect.poll(() => state.left).toHaveLength(1);
    expect(answer().searchParams.get("state")).toBe("1e3");
    expect(await client.listAssistants()).toHaveLength(1);
  });

  test("works without a subscription on a new device, saying the assistant can only read for now", async () => {
    const client = open((local) => consentAddress(local, { scope: "read write" }), {
      subscribed: false,
      onboardingLeftAt: {
        step: "save_list",
        answers: { lists_most: ["groceries"], shares_with: ["just_me"] },
      },
    });
    await expect.element(heading()).toHaveTextContent("Connect Tastik");
    await expect
      .element(page.getByText("Until you subscribe, it can only read your lists."))
      .toBeVisible();
    await page.getByText("Read only", { exact: true }).click();
    await expect
      .element(page.getByText("Until you subscribe, it can only read your lists."))
      .toBeVisible();
    await allow().click();
    await expect.poll(() => state.left).toHaveLength(1);
    expect(await client.listAssistants()).toEqual([expect.objectContaining({ scope: "read" })]);
  });

  test("keeps a very long assistant name and address inside the screen", async () => {
    const name = "Assistant".repeat(22);
    const host = `${"a".repeat(60)}.${"b".repeat(60)}.example`;
    open((client) =>
      consentAddress(client, { clientName: name, redirectUri: `https://${host}/callback` }),
    );
    await expect.element(page.getByText(`${name} wants to use your Tastik lists.`)).toBeVisible();
    await expect.element(page.getByText(`After you choose, you go back to ${host}.`)).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("offline, waits for a connection, and Allow says it needs one", async () => {
    const client = open(assistantConsentRoute);
    await expect.element(page.getByRole("link", { name: "Back to your lists" })).toBeVisible();
    onlineManager.setOnline(false);
    await state.router.router.navigate({ href: consentAddress(client) });
    await expect
      .element(
        page
          .getByRole("main")
          .getByText("This isn't saved on this device yet. It opens when you're back online."),
      )
      .toBeVisible();
    onlineManager.setOnline(true);
    await expect.element(allow()).toBeVisible();
    onlineManager.setOnline(false);
    await allow().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("This change needs a connection.");
    await expect.element(allow()).toBeEnabled();
    expect(state.left).toEqual([]);
    expect(await client.listAssistants()).toEqual([]);
  });
});
