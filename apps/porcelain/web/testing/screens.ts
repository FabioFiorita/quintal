import type { Commit } from "./harbor.ts";

const every = (names: readonly string[], write: (name: string, screen: string) => string[]) =>
  Object.fromEntries(
    names.map((name, index) => {
      const [path = "", ...text] = write(name, screens[index % screens.length]!);
      return [path, `${text.join("\n")}\n`];
    }),
  );

const screens = ["fares", "map", "tides", "weather", "lost-property", "contact"];
const boards = ["departures", "arrivals"];
const menus = [...screens, "home"];
const links = [
  "email",
  "map-pin",
  "newsletter",
  "poster",
  "receipt",
  "refund",
  "reminder",
  "schedule",
  "season-pass",
  "share",
  "shortcut",
  "sign",
  "sms",
  "ticket",
  "widget",
];

const called = (name: string) =>
  name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());

const screen = (path: string, name: string) => [
  path,
  `export function ${called(name)}() {`,
  `  return { title: "${name.replace("-", " ")}", body: "Everything about ${name}." };`,
  "}",
];

const board = (path: string, format: string, name: string) => [
  path,
  `import { clock } from "${format}";`,
  "",
  "interface Ferry {",
  "  readonly route: string;",
  "  readonly at: Date;",
  "}",
  "",
  `export function ${name}(ferries: readonly Ferry[]) {`,
  "  return ferries.map(({ route, at }) => `${clock(at)}  ${route}`);",
  "}",
];

const pier = (path: string, session: string, chosen: string) => [
  path,
  `import { session } from "${session}";`,
  "",
  "export function pier(names: readonly string[]) {",
  `  const chosen = ${chosen};`,
  "  return {",
  '    title: "Your pier",',
  "    body: names.map((name) => (name === chosen ? `${name}, chosen` : name)),",
  "    choose: (name: string) => session.set(name),",
  "  };",
  "}",
];

const text = (...lines: string[]) => `${lines.join("\n")}\n`;

export const flatCommits: readonly Commit[] = [
  {
    message: "Keep every screen in one folder",
    files: {
      ...every(screens, (name) => screen(`src/screens/${name}.ts`, name)),
      ...every(boards, (name) => board(`src/screens/${name}.ts`, "../format/clock.ts", name)),
      ...every(["pier"], () => pier("src/screens/pier.ts", "../session.ts", "session.get()")),
      ...every(menus, (name, to) => [
        `src/menu/${name}.ts`,
        `import { ${called(to)} } from "../screens/${to}.ts";`,
        "",
        `export const item = { label: "${name}", open: () => ${called(to)}() };`,
      ]),
      ...every(links, (name, to) => [
        `src/links/${name}.ts`,
        `import { ${called(to)} } from "../screens/${to}.ts";`,
        "",
        `export const link = { path: "/${name}", screen: ${called(to)} };`,
      ]),
      "src/app.ts": text(
        'import { pier } from "./screens/pier.ts";',
        "",
        "export const start = (piers: readonly string[]) => pier(piers);",
      ),
      "src/session.ts": text(
        "let chosen: string | undefined;",
        "",
        "export const session = {",
        "  get: () => chosen,",
        "  set: (pier: string) => {",
        "    chosen = pier;",
        "  },",
        "};",
      ),
      "src/format/clock.ts": text(
        "export const clock = (at: Date) => at.toISOString().slice(11, 16);",
      ),
      "src/format/late.ts": text("export const late = (minutes: number) => `Delay: ${minutes}`;"),
      "test/screens.test.ts": text(
        'import { expect, test } from "vitest";',
        'import { start } from "../src/app.ts";',
        "",
        'test("starts on the piers", () => {',
        '  expect(start(["North"]).title).toBe("Your pier");',
        "});",
        "",
        'test("lists every pier", () => {',
        '  expect(start(["North", "South"]).body).toHaveLength(2);',
        "});",
      ),
    },
  },
];

export const folderCommits: readonly Commit[] = [
  {
    message: "Give each screen its own folder",
    gone: ["src/screens"],
    files: {
      ...every(screens, (name) => screen(`src/features/${name}/${name}.ts`, name)),
      ...every(boards, (name) =>
        board(`src/features/${name}/${name}.ts`, "../../format/clock.ts", name),
      ),
      ...every(["pier"], () =>
        pier("src/features/pier/pier.ts", "../../session.ts", "session.get() ?? names[0]"),
      ),
      ...every(menus, (name, to) => [
        `src/menu/${name}.ts`,
        "export const item = {",
        `  label: "${name}",`,
        `  open: async () => (await import("../features/${to}/${to}.ts")).${called(to)}(),`,
        "};",
      ]),
      ...every(links, (name, to) => [
        `src/links/${name}.ts`,
        `import { ${called(to)} } from "../features/${to}/${to}.ts";`,
        "",
        `export const link = { path: "/${name}", screen: ${called(to)} };`,
      ]),
      "src/app.ts": text(
        'import { pier } from "./features/pier/pier.ts";',
        "",
        "export const start = (piers: readonly string[]) => pier(piers);",
        "",
        "export const open = (name: string) => import(`./features/${name}/${name}.ts`);",
      ),
      "src/session.ts": text(
        'import { readFileSync, writeFileSync } from "node:fs";',
        "",
        'const kept = ".chosen-pier";',
        "",
        "export const session = {",
        '  get: () => readFileSync(kept, { encoding: "utf8", flag: "a+" }) || undefined,',
        "  set: (pier: string) => writeFileSync(kept, pier),",
        "};",
      ),
      "test/screens.test.ts": text(
        'import { expect, test } from "vitest";',
        'import { start } from "../src/app.ts";',
        "",
        'test("lists every pier", () => {',
        '  expect(start(["North", "South"]).body).toHaveLength(2);',
        "});",
      ),
      "test/pier.test.ts": text(
        'import { expect, test } from "vitest";',
        'import { session } from "../src/session.ts";',
        "",
        'test("remembers the pier", () => {',
        '  session.set("South");',
        '  expect(session.get()).toBe("South");',
        "});",
      ),
      "docs/screens.md": text("# Screens", "", "Each screen has a folder in `src/features`."),
    },
  },
  {
    message: "Say how late a ferry is in words",
    files: {
      "src/format/late.ts": text(
        "export const late = (minutes: number) =>",
        '  minutes < 1 ? "On time" : `${minutes} min late`;',
      ),
    },
  },
];
