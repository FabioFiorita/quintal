import { proofOfTheAssistant, type TastikSandbox } from "@tastik/client/sandbox";
import { sandboxPassword } from "@quintal/api/sandbox/address";
import { onlineManager } from "@tanstack/react-query";
import { assistantConsentRoute, type AssistantScope } from "@tastik/contracts";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

type LocalClient = TastikSandbox;

const callback = "https://assistant.example/callback";

async function consentAddress(
  client: LocalClient,
  {
    clientName = "Claude",
    scope = "read",
    state = "1e3",
    redirectUri = callback,
  }: { clientName?: string | null; scope?: string; state?: string; redirectUri?: string } = {},
) {
  const clientId = await client.registerAssistant({ clientName, redirectUri });
  const request = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    ...proofOfTheAssistant,
    scope,
    state,
  });
  return `${assistantConsentRoute}?${request}`;
}

describe("connecting an assistant", () => {
  const { state, open } = useTestApp(320);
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
    await open((client) => consentAddress(client, { scope: "read write" }));
    await expect.element(heading()).toHaveTextContent("Connect Tastik");
    await expect
      .element(page.getByText("Claude wants to use your Tastik lists.", { exact: true }))
      .toBeVisible();
    await expect
      .element(page.getByText("After you choose, you go back to assistant.example."))
      .toBeVisible();
    await expect.element(page.getByRole("radio", { name: "Read only" })).not.toBeChecked();
    await expect.element(page.getByRole("radio", { name: "Read and change" })).toBeChecked();
    expect(document.documentElement.scrollWidth).toBe(320);
  });

  test.each<[string, AssistantScope]>([
    ["Read only", "read"],
    ["Read and change", "read write"],
  ])("choosing %s and Allow connects the assistant with that access", async (label, scope) => {
    const client = await open((local) =>
      consentAddress(local, { scope: scope === "read" ? "read write" : "read" }),
    );
    await page.getByText(label, { exact: true }).click();
    await expect.element(page.getByRole("radio", { name: label })).toBeChecked();
    await allow().click();
    await expect.poll(() => state.left).toHaveLength(1);
    expect(answer().searchParams.get("code")).toBeTruthy();
    expect(answer().searchParams.get("state")).toBe("1e3");
    expect(`${answer().origin}${answer().pathname}`).toBe(callback);
    await client.returnToAssistant(answer().href);
    expect(await client.listAssistants()).toEqual([
      expect.objectContaining({ clientName: "Claude", scope }),
    ]);
    expect(state.analytics.read().at(-1)).toEqual({
      event: "assistant_connected",
      properties: { scope },
    });
  });

  test("Cancel tells the assistant no and connects nothing", async () => {
    const client = await open((local) => consentAddress(local));
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect.poll(() => state.left).toHaveLength(1);
    expect(answer().searchParams.get("error")).toBe("access_denied");
    expect(answer().searchParams.get("state")).toBe("1e3");
    expect(answer().searchParams.has("code")).toBe(false);
    expect(await client.listAssistants()).toEqual([]);
  });

  test("after signing in, comes back to the same request", async () => {
    const client = await open((local) => consentAddress(local, { state: "1e3" }), {
      signedOut: true,
    });
    await expect.element(heading()).toHaveTextContent("Sign in");
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill(sandboxPassword);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect.element(heading()).toHaveTextContent("Connect Tastik");
    await allow().click();
    await expect.poll(() => state.left).toHaveLength(1);
    expect(answer().searchParams.get("state")).toBe("1e3");
    await client.returnToAssistant(answer().href);
    expect(await client.listAssistants()).toHaveLength(1);
  });

  test("works without a subscription on a new device, saying the assistant can only read for now", async () => {
    const client = await open((local) => consentAddress(local, { scope: "read write" }), {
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
    await client.returnToAssistant(answer().href);
    expect(await client.listAssistants()).toEqual([expect.objectContaining({ scope: "read" })]);
  });
});
