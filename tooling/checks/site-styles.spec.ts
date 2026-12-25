import { expect, it } from "vitest";
import { partsWithoutStyles } from "./site-styles.ts";

it("names each part of the web app a site shows without its styles", () => {
  const files = (sources: string) =>
    new Map([
      ["apps/tastik/site/src/styles/site.css", sources],
      ["apps/tastik/site/src/home.tsx", 'import { Board } from "@tastik/web/board";'],
      ["apps/tastik/web/package.json", '{ "exports": { "./board": "./src/ui/board.tsx" } }'],
      ["apps/tastik/web/src/ui/board.tsx", 'import { Card } from "./card.tsx";'],
      ["apps/tastik/web/src/ui/card.tsx", ""],
    ]);
  expect(partsWithoutStyles("tastik", files('@source "../../../web/src/ui/board.tsx";'))).toEqual([
    "apps/tastik/web/src/ui/card.tsx",
  ]);
  expect(
    partsWithoutStyles("tastik", files('@source "../../../web/src/ui/{board,card}.tsx";')),
  ).toEqual([]);
});
