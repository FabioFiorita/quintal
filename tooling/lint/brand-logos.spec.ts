import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const source = (path: string) =>
  readFileSync(new URL(`../../packages/ui/src/${path}`, import.meta.url), "utf8");
const drawing = (text: string) => ({
  viewBox: text.match(/viewBox="[^"]+"/g),
  paths: text.match(/\sd="[^"]+"/g),
  colors: [...new Set(text.match(/(?:stopColor|fill)="#[^"]+"/g))].sort(),
});
const logo = (text: string, name: string) =>
  text.slice(
    text.indexOf(`function ${name}`),
    text.indexOf("\n}\n", text.indexOf(`function ${name}`)),
  );

test.each([
  ["AppleGlyph", "apple.tsx"],
  ["GoogleLogo", "google.tsx"],
])("the phone's %s draws the same logo as svgl's %s on the web", (name, file) => {
  const phone = drawing(logo(source("mobile/brand-logos.tsx"), name));
  const web = drawing(source(`ui/shadcn/${file}`));
  expect(phone.paths?.length).toBeGreaterThan(0);
  expect(phone).toEqual(web);
});
