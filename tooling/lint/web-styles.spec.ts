import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  importedKeyframes,
  keyframesCollisionMessage,
  missingTokenMessage,
  missingTokenProblems,
  stylesheetProblems,
  templateProblems,
  webStyleMessage,
} from "./web-styles.ts";
import { uiMessages } from "./ui-patterns.ts";

const entry = `@import "@quintal/ui/web/base.css";
@import "@fontsource-variable/figtree";

@custom-variant print (@media print);

@font-face {
  font-family: "Instrument Sans";
  src: url("/fonts/instrument-sans.woff2") format("woff2");
}

:root {
  color-scheme: light dark;
  --ground: light-dark(#f3f8f4, #07140e);
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --ground: #07140e;
  }
}

@theme inline {
  --color-*: initial;
  --color-ground: var(--ground);
  --animate-arrive: arrive 300ms ease both;

  @keyframes arrive {
    from { opacity: 0; }
  }
}

@layer base {
  body {
    @apply bg-ground font-sans;
  }

  @media (prefers-reduced-motion: reduce) {
    * {
      @apply animate-none!;
    }
  }
}
`;

describe("web styles", () => {
  test("reject hand-written rules in the entry, with the line and the fix", () => {
    const problems = stylesheetProblems(
      "apps/tastik/site/src/styles/site.css",
      `${entry}
.card {
  display: flex;
  border-radius: 10px;
}

@layer base {
  :focus-visible {
    outline: 2px solid var(--focus);
  }
}

:root {
  font-size: 16px;
}
`,
    );
    expect(problems.map((problem) => problem.line)).toEqual([44, 49, 55]);
    expect(problems[0]?.message).toBe(webStyleMessage);
    expect(webStyleMessage).toMatch(/Tailwind classes and theme tokens/);
  });

  test("require the shared base, which scans the shared web parts", () => {
    const tailwindAlone = entry.replace("@quintal/ui/web/base.css", "tailwindcss");
    expect(stylesheetProblems("apps/tastik/web/src/theme.css", entry)).toEqual([]);
    expect(stylesheetProblems("apps/tastik/web/src/theme.css", tailwindAlone)).toEqual([
      { path: "apps/tastik/web/src/theme.css", line: 1, message: webStyleMessage },
    ]);
  });

  test("accept a site entry that imports its product's web theme instead of Tailwind", () => {
    const site = `@import "@tastik/web/theme.css";\n\n@layer base {\n  li {\n    @apply text-pretty;\n  }\n}\n`;
    expect(stylesheetProblems("apps/tastik/site/src/styles/site.css", site)).toEqual([]);
    expect(stylesheetProblems("apps/capshug/site/src/styles/site.css", site)).toEqual([
      { path: "apps/capshug/site/src/styles/site.css", line: 1, message: webStyleMessage },
    ]);
  });

  test("reject style tags, inline styles and raw colors in Astro templates", () => {
    const problems = templateProblems(
      "apps/tastik/site/src/components/home.astro",
      `---
const color = "#0f5f43";
---
<main class="bg-ground">
  <p style="color: red">Hi</p>
  <p class="text-[#ff0000]">Hi</p>
  <a href="#content" class="bg-[rgb(0_0_0)]">Skip</a>
  <p class="text-red-500">Hi</p>
  <p class="hover:bg-slate-900/50 p-2">Hi</p>
  <p class:list={["text-white", { "border-black": true }]}>Hi</p>
  <svg><circle r="2" fill="#ff9500" /><path stroke="rgb(0 0 0)" /></svg>
</main>
<style>
  main { padding: 0; }
</style>
`,
    );
    expect(problems.map((problem) => problem.line)).toEqual([5, 6, 7, 8, 9, 10, 11, 13]);
  });

  test("reject facts chained with a middle dot in Astro templates, written or escaped, outside the browser tab title", () => {
    const problems = templateProblems(
      "apps/tastik/site/src/components/legal.astro",
      `---\nconst page = "privacy";\n---\n<Layout title={\`\${t("privacy.title")} · Tastik\`}>\n  <h1>{\`\${t("privacy.title")} · Tastik\`}</h1>\n  <p>Terms &middot; Privacy</p>\n  <p>Terms &#183; Privacy</p>\n  <p>Terms and privacy</p>\n</Layout>\n`,
    );
    expect(problems).toEqual(
      [5, 6, 7].map((line) => ({
        path: "apps/tastik/site/src/components/legal.astro",
        line,
        message: uiMessages.middleDots,
      })),
    );
  });

  test("reject an entry that defines animations without turning them off for reduced motion", () => {
    const withoutReducedMotion = entry.replace(
      /\n  @media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\n  \}\n/,
      "\n",
    );
    expect(withoutReducedMotion).not.toContain("prefers-reduced-motion");
    expect(stylesheetProblems("apps/tastik/web/src/theme.css", withoutReducedMotion)).toEqual([
      { path: "apps/tastik/web/src/theme.css", line: 25, message: uiMessages.reducedMotion },
    ]);
    const withBaseRule = withoutReducedMotion.replace(
      "@apply bg-ground font-sans;",
      "@apply bg-ground font-sans;\n  }\n\n  * {\n    @apply motion-reduce:animate-none! motion-reduce:transition-none!;",
    );
    expect(stylesheetProblems("apps/tastik/web/src/theme.css", withBaseRule)).toEqual([]);
  });

  test("reject keyframes that replace ones an imported stylesheet defines, such as tw-animate-css's enter", () => {
    const theme = "apps/tastik/web/src/theme.css";
    const imported = new Map([
      ["enter", "tw-animate-css"],
      ["exit", "tw-animate-css"],
      ["spin", "tailwindcss"],
    ]);
    const planted = entry.replace(
      "  @keyframes arrive {",
      "  @keyframes enter {\n    from { opacity: 0; }\n  }\n\n  @keyframes arrive {",
    );
    expect(stylesheetProblems(theme, planted, imported)).toEqual([
      { path: theme, line: 27, message: keyframesCollisionMessage("enter", "tw-animate-css") },
    ]);
    expect(keyframesCollisionMessage("enter", "tw-animate-css")).toMatch(/such as rise/);
    const renamed = planted.replace("@keyframes enter {", "@keyframes rise {");
    expect(stylesheetProblems(theme, renamed, imported)).toEqual([]);
  });

  test("find the keyframes an entry imports, through packages and the product theme", () => {
    const root = mkdtempSync(join(tmpdir(), "quintal-web-styles-"));
    try {
      const write = (path: string, source: string) => {
        mkdirSync(join(root, path, ".."), { recursive: true });
        writeFileSync(join(root, path), source);
      };
      write(
        "node_modules/tw-animate-css/package.json",
        JSON.stringify({ exports: { ".": { style: "./dist/tw-animate.css" } } }),
      );
      write(
        "node_modules/tw-animate-css/dist/tw-animate.css",
        "@theme inline {\n  @keyframes enter {\n    from { opacity: 0; }\n  }\n}\n@keyframes exit {\n  to { opacity: 0; }\n}\n",
      );
      write("node_modules/tailwindcss/package.json", JSON.stringify({ style: "index.css" }));
      write(
        "node_modules/tailwindcss/index.css",
        "@keyframes spin {\n  to { rotate: 1turn; }\n}\n",
      );
      write(
        "apps/tastik/web/package.json",
        JSON.stringify({ exports: { "./theme.css": "./src/theme.css" } }),
      );
      const themeSource = '@import "tailwindcss";\n@import "tw-animate-css";\n';
      write("apps/tastik/web/src/theme.css", themeSource);
      mkdirSync(join(root, "apps/tastik/site/node_modules/@tastik"), { recursive: true });
      symlinkSync(
        join(root, "apps/tastik/web"),
        join(root, "apps/tastik/site/node_modules/@tastik/web"),
      );
      expect(importedKeyframes(join(root, "apps/tastik/web/src/theme.css"), themeSource)).toEqual(
        new Map([
          ["spin", "tailwindcss"],
          ["enter", "tw-animate-css"],
          ["exit", "tw-animate-css"],
        ]),
      );
      expect(
        importedKeyframes(
          join(root, "apps/tastik/site/src/styles/site.css"),
          '@import "@tastik/web/theme.css";\n',
        ),
      ).toEqual(
        new Map([
          ["spin", "@tastik/web/theme.css"],
          ["enter", "@tastik/web/theme.css"],
          ["exit", "@tastik/web/theme.css"],
        ]),
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("reject a web theme without a colour that a shared part uses and another theme has", () => {
    const part = {
      path: "packages/auth/src/web/account-menu.tsx",
      source: '<b className="rounded-sm bg-sidebar-primary hover:text-sidebar/60" />',
    };
    const theme = (app: string, ...names: string[]) => ({
      path: `apps/${app}/web/src/theme.css`,
      source: `@theme inline {\n${names.map((name) => `  --color-${name}: red;\n`).join("")}}\n`,
    });
    const full = theme("tastik", "sidebar", "sidebar-primary", "coral");
    expect(missingTokenProblems([part, full, theme("porcelain", "sidebar")])).toEqual([
      {
        path: "apps/porcelain/web/src/theme.css",
        line: 1,
        message: missingTokenMessage("sidebar-primary", part.path),
      },
    ]);
    expect(
      missingTokenProblems([part, full, theme("porcelain", "sidebar", "sidebar-primary")]),
    ).toEqual([]);
  });
});
