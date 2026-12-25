import { expect, it } from "vitest";
import { legalServices, legalText } from "./legal.ts";

it.each([
  ["en", "Updated December 24, 2026"],
  ["pt-BR", "Updated 24 de dezembro de 2026"],
] as const)(
  "writes a legal document's date the way %s does, and its address",
  (locale, updated) => {
    const words = {
      "privacy.title": "Privacy",
      "privacy.updated": "Updated {{date}}",
      "privacy.1": "Write to {{email}}.",
      "privacy.services.expo": "Sends notifications.",
    };
    const text = legalText<keyof typeof words>(
      {
        title: "privacy.title",
        description: "privacy.title",
        updated: { on: "2026-12-24", words: "privacy.updated" },
        sections: [
          {
            title: "privacy.title",
            services: legalServices("expo"),
            paragraphs: ["privacy.1"],
          },
        ],
      },
      {
        locale,
        email: "help@example.com",
        translate: (key, { email, date }) =>
          words[key].replace("{{email}}", email).replace("{{date}}", date),
      },
    );
    expect(text.updated).toBe(updated);
    expect(text.sections).toEqual([
      {
        key: "privacy.title",
        title: "Privacy",
        services: [{ name: "Expo", url: "https://expo.dev/privacy", role: "Sends notifications." }],
        paragraphs: ["Write to help@example.com."],
      },
    ]);
  },
);
