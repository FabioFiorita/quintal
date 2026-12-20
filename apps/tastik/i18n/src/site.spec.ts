import { describe, expect, it } from "vitest";
import { sitePath } from "./site.ts";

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
});
