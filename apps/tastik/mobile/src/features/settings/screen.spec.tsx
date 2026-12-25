import type { createLocalTastikClient } from "@tastik/client/local";
import type { AssistantScope } from "@tastik/contracts";
import { onlineManager } from "@tanstack/react-query";
import { Linking } from "react-native";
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
    await asked.getByRole("button", { name: "Cancel" }).click();
    expect(await client.listAssistants()).toHaveLength(2);
    await page.getByRole("button", { name: "Disconnect Claude" }).click();
    const release = client.holdNext("disconnectAssistant");
    await asked.getByRole("button", { name: "Disconnect" }).click();
    await expect.element(page.getByText("Claude", { exact: true })).not.toBeInTheDocument();
    await expect.element(page.getByText("Cursor", { exact: true })).toBeVisible();
    release();
    await expect.element(page.getByText("Cursor", { exact: true })).toBeVisible();
    expect((await client.listAssistants()).map((assistant) => assistant.clientName)).toEqual([
      "Cursor",
    ]);
    expect(analytics.read().at(-1)).toEqual({ event: "assistant_disconnected", properties: {} });
  });

  test("PLT-13: with no email app, Support says where to write", async () => {
    const openURL = vi.spyOn(Linking, "openURL").mockRejectedValue(new Error("No Activity found"));
    await show(<HelpRoute />, { locale: "en" });
    await page.getByRole("button", { name: "Contact support", exact: true }).click();
    await expect
      .element(
        page.getByRole("alertdialog", {
          name: "No email app found. Write to support@tastik.fabiofiorita.com.",
        }),
      )
      .toBeVisible();
    openURL.mockRestore();
  });
});
