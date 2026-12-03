import { existsSync, readdirSync, readFileSync } from "node:fs";
import { parseStylesheet, type Node, type Problem } from "./web-styles.ts";

export const mobileTokenMessage =
  "The phone app uses the web app's shadcn preset tokens with the same names and values, so both look alike and share one vocabulary. Copy the token from the web app's src/styles.css instead of adding a phone-only name or value.";

interface Token {
  readonly value: string;
  readonly line: number;
}

type Tokens = Map<string, Token>;

const themes = ["light", "dark"] as const;

function declarations(nodes: readonly Node[]): Tokens {
  const tokens: Tokens = new Map();
  for (const node of nodes) {
    if (node.kind !== "statement") continue;
    const match = /^(--[\w-]+)\s*:\s*([\s\S]+)$/.exec(node.text);
    if (match?.[1] && match[2])
      tokens.set(match[1], { value: match[2].replace(/\s+/g, " ").trim(), line: node.line });
  }
  return tokens;
}

function children(nodes: readonly Node[], prelude: RegExp): Node[] {
  return nodes.flatMap((node) =>
    node.kind === "block" && prelude.test(node.prelude) ? node.children : [],
  );
}

function themeMappings(nodes: readonly Node[]): Tokens {
  const tokens = declarations(children(nodes, /^@theme\b/));
  for (const name of tokens.keys()) if (!/^--(?:color|radius)-/.test(name)) tokens.delete(name);
  return tokens;
}

export function webTokens(source: string) {
  const nodes = parseStylesheet(source);
  const light = declarations(children(nodes, /^:root$/));
  const dark = new Map([...light, ...declarations(children(nodes, /^\.dark$/))]);
  return { light, dark, mappings: themeMappings(nodes) };
}

export function mobileTokens(source: string) {
  const nodes = parseStylesheet(source);
  const root = children(children(nodes, /^@layer theme$/), /^:root$/);
  const shared = declarations(root);
  const variant = (theme: string) =>
    new Map([...shared, ...declarations(children(root, new RegExp(`^@variant ${theme}$`)))]);
  return { light: variant("light"), dark: variant("dark"), mappings: themeMappings(nodes) };
}

export function mobileTokenProblems(
  mobilePath: string,
  mobileSource: string,
  webSource: string,
): Problem[] {
  const web = webTokens(webSource);
  const mobile = mobileTokens(mobileSource);
  if (mobile.light.size === 0)
    return [
      {
        path: mobilePath,
        line: 1,
        message: `No tokens found under @layer theme { :root { @variant light { … } } }. ${mobileTokenMessage}`,
      },
    ];
  const problems: Problem[] = [];
  const compare = (label: string, phone: Tokens, preset: Tokens) => {
    for (const [name, { value, line }] of phone) {
      const expected = preset.get(name)?.value;
      if (expected === value) continue;
      const found =
        expected === undefined
          ? `${name} (${label}) isn't in the web preset.`
          : `${name} (${label}) is ${value}, the web preset has ${expected}.`;
      problems.push({ path: mobilePath, line, message: `${found} ${mobileTokenMessage}` });
    }
  };
  for (const theme of themes) compare(theme, mobile[theme], web[theme]);
  compare("@theme", mobile.mappings, web.mappings);
  return problems;
}

const mobileTheme = "mobile/src/ui/theme.css";
const webStyles = "web/src/styles.css";

if (import.meta.main) {
  const problems = readdirSync("apps")
    .map((product) => `apps/${product}`)
    .filter((app) => existsSync(`${app}/${mobileTheme}`) && existsSync(`${app}/${webStyles}`))
    .flatMap((app) =>
      mobileTokenProblems(
        `${app}/${mobileTheme}`,
        readFileSync(`${app}/${mobileTheme}`, "utf8"),
        readFileSync(`${app}/${webStyles}`, "utf8"),
      ),
    );
  for (const problem of problems)
    console.error(`${problem.path}:${problem.line}: ${problem.message}`);
  if (problems.length > 0) process.exitCode = 1;
}
