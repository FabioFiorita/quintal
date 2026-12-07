import { describe, expect, it } from "vitest";
import { siteFooterLinks, sitePath } from "./site.ts";

describe("the site's addresses", () => {
  it("put each page at the same path in each language", () => {
    expect(sitePath("en", "privacy")).toBe("/privacy");
    expect(sitePath("pt-BR", "privacy")).toBe("/pt-BR/privacy");
    expect(sitePath("en", "home")).toBe("/");
    expect(sitePath("pt-BR", "home")).toBe("/pt-BR");
    expect(sitePath("en", "assistants")).toBe("/assistants");
    expect(sitePath("pt-BR", "assistants")).toBe("/pt-BR/assistants");
    expect(sitePath("en", "download")).toBe("/download");
    expect(sitePath("pt-BR", "download")).toBe("/pt-BR/download");
  });

  it("link the footer to the pages in the reader's language", () => {
    expect(siteFooterLinks("pt-BR")).toEqual([
      { label: "nav.privacy", path: "/pt-BR/privacy" },
      { label: "nav.terms", path: "/pt-BR/terms" },
      { label: "nav.support", path: "/pt-BR/support" },
      { label: "footer.assistants", path: "/pt-BR/assistants" },
    ]);
  });
});
