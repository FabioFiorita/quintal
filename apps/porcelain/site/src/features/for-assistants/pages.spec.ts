import { siteOrigin } from "@porcelain/i18n/site";
import { locales } from "@quintal/i18n/locales";
import { describe, expect, it } from "vitest";
import { assistantSummary } from "./llms.ts";
import { homePage } from "./pages.ts";

const site = new URL(siteOrigin);

describe("the pages for AI assistants", () => {
  it("say there's no installer yet, and never offer a plan or a store", () => {
    expect(assistantSummary(site)).toContain("there's no installer yet");
    expect(homePage("en", site)).toContain("there's no installer yet");
    expect(homePage("pt-BR", site)).toContain("não existe instalador");
    for (const text of [assistantSummary(site), ...locales.map((one) => homePage(one, site))]) {
      expect(text).not.toMatch(/undefined|App Store|\[\[/);
      expect(text).toContain("PolyForm Strict");
    }
  });
});
