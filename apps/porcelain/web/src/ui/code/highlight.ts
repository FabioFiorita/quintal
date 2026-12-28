import type { ThemeRegistration } from "shiki/core";

export type TokenKind = "plain" | "keyword" | "string" | "function" | "constant" | "comment";

export interface Token {
  readonly text: string;
  readonly kind: TokenKind;
}

const languages = {
  astro: () => import("shiki/langs/astro.mjs"),
  bash: () => import("shiki/langs/bash.mjs"),
  c: () => import("shiki/langs/c.mjs"),
  cpp: () => import("shiki/langs/cpp.mjs"),
  csharp: () => import("shiki/langs/csharp.mjs"),
  css: () => import("shiki/langs/css.mjs"),
  docker: () => import("shiki/langs/docker.mjs"),
  go: () => import("shiki/langs/go.mjs"),
  graphql: () => import("shiki/langs/graphql.mjs"),
  html: () => import("shiki/langs/html.mjs"),
  java: () => import("shiki/langs/java.mjs"),
  json: () => import("shiki/langs/jsonc.mjs"),
  kotlin: () => import("shiki/langs/kotlin.mjs"),
  markdown: () => import("shiki/langs/markdown.mjs"),
  php: () => import("shiki/langs/php.mjs"),
  prisma: () => import("shiki/langs/prisma.mjs"),
  python: () => import("shiki/langs/python.mjs"),
  ruby: () => import("shiki/langs/ruby.mjs"),
  rust: () => import("shiki/langs/rust.mjs"),
  sql: () => import("shiki/langs/sql.mjs"),
  swift: () => import("shiki/langs/swift.mjs"),
  toml: () => import("shiki/langs/toml.mjs"),
  tsx: () => import("shiki/langs/tsx.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  vue: () => import("shiki/langs/vue.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
};

type Language = keyof typeof languages;

const byExtension: Readonly<Record<string, Language>> = {
  astro: "astro",
  bash: "bash",
  c: "c",
  cc: "cpp",
  cjs: "typescript",
  cpp: "cpp",
  cs: "csharp",
  css: "css",
  dockerfile: "docker",
  go: "go",
  gql: "graphql",
  graphql: "graphql",
  h: "cpp",
  htm: "html",
  html: "html",
  java: "java",
  js: "typescript",
  json: "json",
  jsonc: "json",
  jsx: "tsx",
  kt: "kotlin",
  kts: "kotlin",
  md: "markdown",
  mdx: "markdown",
  mjs: "typescript",
  mts: "typescript",
  cts: "typescript",
  php: "php",
  prisma: "prisma",
  py: "python",
  rb: "ruby",
  rs: "rust",
  sh: "bash",
  sql: "sql",
  svg: "html",
  swift: "swift",
  toml: "toml",
  ts: "typescript",
  tsx: "tsx",
  vue: "vue",
  xml: "html",
  yaml: "yaml",
  yml: "yaml",
  zsh: "bash",
};

export const languageOf = (path: string) =>
  byExtension[(path.split(/[./]/).at(-1) ?? "").toLowerCase()];

const kinds: Readonly<Record<string, TokenKind>> = {
  "#000001": "keyword",
  "#000002": "string",
  "#000003": "function",
  "#000004": "constant",
  "#000005": "comment",
};

const colored = (foreground: string, scope: string[]) => ({ scope, settings: { foreground } });

const theme: ThemeRegistration = {
  name: "porcelain",
  type: "light",
  fg: "#000000",
  bg: "#ffffff",
  settings: [
    { settings: { foreground: "#000000", background: "#ffffff" } },
    colored("#000001", ["keyword", "storage", "variable.language", "entity.name.tag"]),
    colored("#000000", ["keyword.operator", "storage.type.function.arrow"]),
    colored("#000001", ["keyword.operator.new", "keyword.operator.expression"]),
    colored("#000002", ["string", "markup.inline.raw", "punctuation.definition.string"]),
    colored("#000003", [
      "entity.name.function",
      "support.function",
      "entity.name.type",
      "support.type",
      "support.class",
      "markup.heading",
      "entity.other.attribute-name",
    ]),
    colored("#000004", [
      "constant",
      "variable.other.constant",
      "support.constant",
      "support.type.property-name.json",
    ]),
    colored("#000005", ["comment", "punctuation.definition.comment"]),
  ],
};

async function startHighlighter() {
  const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([
    import("shiki/core"),
    import("shiki/engine/javascript"),
  ]);
  return createHighlighterCore({
    themes: [theme],
    langs: [],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  });
}

let starting: ReturnType<typeof startHighlighter> | undefined;

export async function highlight(code: string, language: Language): Promise<Token[][]> {
  starting ??= startHighlighter();
  const highlighter = await starting;
  const loaded = await languages[language]();
  await highlighter.loadLanguage(loaded.default);
  const name = loaded.default.at(-1)?.name ?? language;
  return highlighter.codeToTokensBase(code, { lang: name, theme: "porcelain" }).map((line) =>
    line.map(({ content, color }) => ({
      text: content,
      kind: kinds[(color ?? "").toLowerCase()] ?? "plain",
    })),
  );
}
