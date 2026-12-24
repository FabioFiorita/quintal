import { llmsText } from "@quintal/landing/pages";
import { pricing, translator } from "@tastik/i18n";
import { sitePath, supportEmail } from "@tastik/i18n/site";
import { connectorUrl, onAppStore } from "../../site.ts";
import { listTypes } from "../try-a-list/list.ts";

export function assistantSummary(origin: URL, released = onAppStore): string {
  const t = translator("en");
  return llmsText({
    origin,
    name: "Tastik",
    translator,
    about: [
      `Kinds of list: ${listTypes.map((type) => t(`try.kind.${type}`)).join(", ")}. The home page describes each one with an example.`,
      ...(released
        ? []
        : ["", "Tastik works in the browser today. The iPhone and iPad app is coming soon."]),
    ],
    pricing,
    freeWeek: "the first week free if eligible",
    path: sitePath,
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
