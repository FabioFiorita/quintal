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

export function themeFont(
  source: string,
  token: "--font-sans" | "--font-heading",
): Token | undefined {
  const font = declarations(children(parseStylesheet(source), /^@theme\b/)).get(token);
  const family = font?.value
    .split(",")[0]
    ?.trim()
    .replace(/^["']|["']$/g, "");
  return font && family ? { value: family.replace(/ Variable$/, ""), line: font.line } : undefined;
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

export function hexColor(color: string): string {
  const match = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/.exec(color);
  if (!match) throw new Error(`Write the preset colour as oklch(L C H), found ${color}.`);
  const [lightness, chroma, hue] = match.slice(1).map(Number) as [number, number, number];
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const channels = linear.map((value) => {
    const encoded = value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, encoded)) * 255)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

export function backgroundColors(
  tokens: { light: Tokens; dark: Tokens },
  stylesheet: string,
): { light: string; dark: string } {
  const background = (theme: (typeof themes)[number]) => {
    const value = tokens[theme].get("--background")?.value;
    if (!value) throw new Error(`The preset in ${stylesheet} has no ${theme} --background.`);
    return hexColor(value);
  };
  return { light: background("light"), dark: background("dark") };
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
  const phoneFont = themeFont(mobileSource, "--font-sans");
  const presetFont = themeFont(webSource, "--font-sans");
  if (presetFont && phoneFont?.value !== presetFont.value)
    problems.push({
      path: mobilePath,
      line: phoneFont?.line ?? 1,
      message: `--font-sans (@theme) is ${phoneFont?.value ?? "missing"}, the web preset's font is ${presetFont.value}. Embed the preset's font in the phone app and name it in --font-sans. ${mobileTokenMessage}`,
    });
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
