import { expect, test } from "vitest";
import { legalPage } from "./legal.ts";

test("links Terms and Privacy to the site's page in the reader's language", () => {
  expect(legalPage("en", "terms")).toBe("https://tastik.fabiofiorita.com/terms");
  expect(legalPage("pt-BR", "privacy")).toBe("https://tastik.fabiofiorita.com/pt-BR/privacy");
});
