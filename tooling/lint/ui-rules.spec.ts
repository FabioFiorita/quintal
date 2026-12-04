import { expect, test } from "vitest";
import { lintAppSnippets } from "./lint-snippet.ts";

const translations = (entries: Record<string, string>) =>
  `export default ${JSON.stringify(entries, null, 2)} as const;\n`;

function diagnostics(stdout: string, rule: string) {
  return stdout.split("\n").filter((line) => line.includes(`ui-rules(${rule})`));
}

test("interface copy in translations fails on dashes, semicolons, generic labels, AI words and trailing arrows", () => {
  const result = lintAppSnippets({
    "i18n/src/locales/en/translation.ts": translations({
      "hero.lead": "Lists for everything — groceries, trips and projects.",
      "hero.spaced": "Lists for everything - groceries and trips.",
      "hero.enDash": "Tick it off – it's done.",
      "form.submit": "Submit",
      "footer.more": "Learn more →",
      "dialog.ok": "OK",
      "hero.vocabulary": "A seamless way to elevate your lists.",
      "site.pricing": "See pricing →",
      "site.next": "Next ->",
      "privacy.joined": "Signing out deletes it; otherwise it stops working.",
    }),
    "i18n/src/locales/pt-BR/translation.ts": translations({
      "form.submit": "Enviar",
      "footer.more": "Saiba mais",
      "hero.vocabulary": "Potencialize suas listas.",
    }),
  });
  expect(result.status, result.stdout).toBe(1);
  expect(diagnostics(result.stdout, "no-dashes"), result.stdout).toHaveLength(3);
  expect(diagnostics(result.stdout, "no-semicolons"), result.stdout).toHaveLength(1);
  expect(diagnostics(result.stdout, "no-generic-labels"), result.stdout).toHaveLength(5);
  expect(diagnostics(result.stdout, "no-ai-vocabulary"), result.stdout).toHaveLength(2);
  expect(diagnostics(result.stdout, "no-label-arrows"), result.stdout).toHaveLength(3);
  expect(result.stdout).toMatch(/unslop 13\): .*End the sentence or use a comma/);
  expect(result.stdout).toMatch(/U22\): .*Name the destination or the result/);
  expect(result.stdout).toMatch(/unslop 28\): .*End the first sentence with a period/);
});

test("interface copy passes when it names the result and writes plain sentences", () => {
  const result = lintAppSnippets({
    "i18n/src/locales/en/translation.ts": translations({
      "hero.lead": "Lists for groceries, trips and projects.",
      "form.submit": "Save password",
      "footer.more": "Read the privacy policy",
      "account.resend": "Send the link again",
      "item.empty": "—",
      "range.items": "1–3 items",
      "stepper.note": "Each row keeps a count you nudge with + and −.",
      "dialog.ok": "Done",
      "site.back": "← Your lists",
      "site.pricing": "See pricing",
      "privacy.split": "Signing out deletes it. Otherwise, it stops working.",
    }),
    "i18n/src/locales/pt-BR/translation.ts": translations({
      "account.resend": "Enviar o link de novo",
      "footer.more": "Ler a política de privacidade",
    }),
  });
  expect(result.status, result.stdout).toBe(0);
});

test("web UI fails on trailing arrows in labels, eyebrows, pulsing dots and edge stripes", () => {
  const result = lintAppSnippets({
    "web/src/features/pricing.tsx": [
      "export const Pricing = () => (",
      "  <section>",
      '    <p className="text-xs font-medium uppercase tracking-widest">Pricing</p>',
      "    <h2>One subscription</h2>",
      '    <span className="size-2 rounded-full bg-primary animate-pulse" />',
      '    <div className="rounded-lg border-l-4 border-primary p-4">Yearly</div>',
      '    <div className="shadow-[inset_3px_0_0_var(--primary)]">Weekly</div>',
      '    <a href="/pricing">See pricing →</a>',
      "  </section>",
      ");",
    ].join("\n"),
    "site/src/features/hero.tsx":
      'export const Hero = ({ next }: { next: string }) => <a href="/">{`${next} →`}</a>;',
    "mobile/src/features/badge.tsx":
      'import { View } from "react-native";\nexport const Badge = () => <View className="uppercase tracking-[0.2em] md:animate-pulse" />;',
  });
  expect(result.status, result.stdout).toBe(1);
  const lines = (rule: string) =>
    diagnostics(result.stdout, rule)
      .map((line) => line.split("/features/")[1]?.split(":").slice(0, 2).join(":"))
      .sort();
  expect(lines("no-eyebrows")).toEqual(["badge.tsx:2", "pricing.tsx:3"]);
  expect(lines("no-pulse")).toEqual(["badge.tsx:2", "pricing.tsx:5"]);
  expect(lines("no-edge-stripes")).toEqual(["pricing.tsx:6", "pricing.tsx:7"]);
  expect(lines("no-label-arrows")).toEqual(["hero.tsx:1", "pricing.tsx:8"]);
});

test("web UI passes with headings, tight tracking, tab underlines, borders all round and back arrows", () => {
  const result = lintAppSnippets({
    "web/src/features/pricing.tsx": [
      "export const Pricing = () => (",
      "  <section>",
      '    <h2 className="font-heading text-3xl font-semibold tracking-tight">One subscription</h2>',
      '    <kbd className="uppercase">K</kbd>',
      '    <div className="rounded-lg border p-4 data-[active]:border-b-2">Yearly</div>',
      '    <div className="shadow-[inset_0_1px_0_var(--border)] border-l">Weekly</div>',
      '    <a href="/">← Your lists</a>',
      '    <a href="https://example.com">Example ↗</a>',
      "  </section>",
      ");",
    ].join("\n"),
  });
  expect(result.status, result.stdout).toBe(0);
});
