import { llmsText } from "@quintal/landing/pages";
import { pricing, translator } from "@tastik/i18n";
import { supportEmail, type SitePage } from "@tastik/i18n/site";
import { connectorUrl, onAppStore } from "../../site.ts";
import { listKinds } from "@tastik/contracts";

export function assistantSummary(origin: URL): string {
  const t = translator("en");
  return llmsText<SitePage>({
    origin,
    name: "Tastik",
    translator,
    about: [
      `Kinds of list: ${listKinds.map((type) => t(`try.kind.${type}`)).join(", ")}. The home page describes each one with an example.`,
      "",
      onAppStore
        ? "The Android app is coming soon. Until then, Tastik works in the browser on Android."
        : "Tastik works in the browser today. The iPhone and iPad app and the Android app are coming soon.",
    ],
    pricing,
    freeWeek: "the first week free if eligible",
    pages: [
      {
        page: "privacy",
        title: "Privacy",
        about: "what Tastik's apps and this site keep about a person, why, and how to ask about it",
      },
      {
        page: "terms",
        title: "Terms",
        about: "the terms for using Tastik on every device and this site",
      },
      { page: "support", title: "Support", about: `write to ${supportEmail}` },
      {
        page: "download",
        title: "Tastik for Mac",
        about: "the latest Mac app for Apple silicon, or a note that it isn't out yet",
      },
      {
        page: "assistants",
        title: "Connect an assistant",
        about: `how a person connects an AI assistant to Tastik's MCP server at ${connectorUrl}, which signs in with OAuth`,
      },
    ],
  });
}
