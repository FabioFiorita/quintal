import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { TryAList } from "./try-a-list.tsx";

it.each([
  ["en", "Drinks, amount", "118.5"],
  ["pt-BR", "Bebidas, valor", "118,50"],
] as const)("offers an inline amount button in %s", (locale, label, value) => {
  const html = renderToStaticMarkup(<TryAList locale={locale} />);
  const buttons = [...html.matchAll(/<button[^>]*aria-label="([^"]+)"[^>]*>([^<]*)<\/button>/g)];
  expect(buttons.map(([, name, text]) => [name, text])).toContainEqual([label, value]);
});
