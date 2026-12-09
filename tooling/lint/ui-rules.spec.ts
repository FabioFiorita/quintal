import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { lintSamples } from "./lint-snippet.ts";

const lint = lintSamples();

const translations = (entries: Record<string, string>) =>
  `export default ${JSON.stringify(entries, null, 2)} as const;\n`;

function diagnostics(stdout: string, rule: string) {
  return stdout.split("\n").filter((line) => line.includes(`ui-rules(${rule})`));
}

const dashedCopy = lint.apps({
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

test("interface copy in translations fails on dashes, semicolons, generic labels, AI words and trailing arrows", () => {
  const result = dashedCopy();
  expect(diagnostics(result.stdout, "no-dashes"), result.stdout).toHaveLength(3);
  expect(diagnostics(result.stdout, "no-semicolons"), result.stdout).toHaveLength(1);
  expect(diagnostics(result.stdout, "no-generic-labels"), result.stdout).toHaveLength(5);
  expect(diagnostics(result.stdout, "no-ai-vocabulary"), result.stdout).toHaveLength(2);
  expect(diagnostics(result.stdout, "no-label-arrows"), result.stdout).toHaveLength(3);
  expect(result.stdout).toMatch(/unslop 13\): .*End the sentence or use a comma/);
  expect(result.stdout).toMatch(/U22\): .*Name the destination or the result/);
  expect(result.stdout).toMatch(/unslop 28\): .*End the first sentence with a period/);
});

const plainCopy = lint.apps({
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

test("interface copy passes when it names the result and writes plain sentences", () => {
  const result = plainCopy();
  expect(result.stdout).toBe("");
});

const dottedFacts = lint.apps({
  "i18n/src/locales/en/translation.ts": translations({
    "today.later": "{{time}} · 1 medicine",
    "landing.note": "7 days free · Cancel any time",
  }),
  "mobile/src/features/today/wording.ts": [
    'export const detail = (time: string) => [time, "50 mg"].join(" · ");',
    'export const escaped = "08:00 \\u00b7 50 mg";',
    "export const templated = (time: string) => `${time} · 1 pill`;",
  ].join("\n"),
  "web/src/features/footer.tsx": [
    "export const Footer = () => (",
    "  <p>",
    "    Terms &middot; Privacy",
    "    <span>Simple &#183; Shared</span>",
    '    <span title="Name &#xB7; A to Z">Sort</span>',
    "  </p>",
    ");",
  ].join("\n"),
  "server/src/features/reports/report-pdf.pure.ts":
    'export const counts = ["On time 6", "Late 2"].join(" · ");',
  "server/src/features/accounts/page.ts": [
    "export const page = (title: string, name: string, when: string) =>",
    "  `<title>${title} · ${name}</title><p>${when} · ${name}</p>`;",
  ].join("\n"),
  "site/src/components/legal.astro":
    "---\nconst title = `Privacy · Tastik`;\n---\n<p>{title}</p>\n",
});

test("interface copy fails on facts chained with a middle dot, written or escaped, in apps, translations, Astro and the server", () => {
  const result = dottedFacts();
  const lines = diagnostics(result.stdout, "no-middle-dots")
    .map((line) => /\/(?:src\/(?:features\/)?)(.+?:\d+):/.exec(line)?.[1] ?? line)
    .sort((a, b) => a.localeCompare(b));
  expect(lines, result.stdout).toEqual([
    "accounts/page.ts:2",
    "components/legal.astro:2",
    "footer.tsx:2",
    "footer.tsx:4",
    "footer.tsx:5",
    "locales/en/translation.ts:2",
    "locales/en/translation.ts:3",
    "reports/report-pdf.pure.ts:1",
    "today/wording.ts:1",
    "today/wording.ts:2",
    "today/wording.ts:3",
  ]);
  expect(result.stdout).toMatch(/U6\): .*Put each fact in its own slot of the row/);
});

const placedFacts = lint.apps({
  "i18n/src/locales/en/translation.ts": translations({
    "today.laterMany": "{{number}} medicines",
    "landing.note": "7 days free on the yearly plan. Cancel any time.",
    "history.boughtFor": "Bought {{amount}} for {{price}}",
  }),
  "mobile/src/features/today/wording.ts":
    'export const facts = (time: string) => [time, "2 at once"].filter(Boolean);\nexport const spoken = (facts: string[]) => facts.join(", ");',
  "web/src/features/footer.tsx": [
    "export const Footer = () => (",
    '  <p className="flex gap-4">',
    '    <a href="/terms">Terms</a>',
    '    <a href="/privacy">Privacy</a>',
    "  </p>",
    ");",
  ].join("\n"),
  "web/src/features/footer.spec.tsx":
    'import { test } from "vitest";\ntest("joins Terms · Privacy", () => undefined);',
  "server/src/features/accounts/page.ts": [
    "export const page = (title: string, name: string) =>",
    "  `<html><head><title>${title} · ${name}</title></head><body><h1>${title}</h1></body></html>`;",
    'export const expired = "<title>This link has expired · Capshug</title>";',
  ].join("\n"),
  "web/src/features/head.tsx": [
    "export const Head = ({ page }: { page: string }) => (",
    "  <head>",
    "    <title>{`${page} · Tastik`}</title>",
    "    <title>Privacy · Tastik</title>",
    "  </head>",
    ");",
  ].join("\n"),
});

test("interface copy passes with each fact in its own place, sentences with commas, dots in the browser tab title, and dots only in tests", () => {
  const result = placedFacts();
  expect(diagnostics(result.stdout, "no-middle-dots"), result.stdout).toEqual([]);
});

const decoratedWebUi = lint.apps({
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

test("web UI fails on trailing arrows in labels, eyebrows, pulsing dots and edge stripes", () => {
  const result = decoratedWebUi();
  const lines = (rule: string) =>
    diagnostics(result.stdout, rule)
      .map((line) => line.split("/features/")[1]?.split(":").slice(0, 2).join(":"))
      .sort();
  expect(lines("no-eyebrows")).toEqual(["badge.tsx:2", "pricing.tsx:3"]);
  expect(lines("no-pulse")).toEqual(["badge.tsx:2", "pricing.tsx:5"]);
  expect(lines("no-edge-stripes")).toEqual(["pricing.tsx:6", "pricing.tsx:7"]);
  expect(lines("no-label-arrows")).toEqual(["hero.tsx:1", "pricing.tsx:8"]);
});

const plainWebUi = lint.apps({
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

test("web UI passes with headings, tight tracking, tab underlines, borders all round and back arrows", () => {
  const result = plainWebUi();
  expect(result.stdout).toBe("");
});

const rawPhoneColors = lint.packages({
  "src/mobile/badge.tsx": [
    'import { Text, TextInput, View } from "react-native";',
    "export const tint = 'oklch(0.5 0.1 20)';",
    "export const Badge = () => (",
    '  <View className="bg-black/40">',
    '    <Text className="text-white">New</Text>',
    '    <TextInput placeholderTextColor="#999999" selectionColor="red" />',
    "  </View>",
    ");",
  ].join("\n"),
  "src/mobile/colors.ts":
    'export const accent = "#ff6600";\nexport const shade = `rgba(0, 0, 0, ${0.5})`;',
});

test("shared phone code fails on colors written into it", () => {
  const result = rawPhoneColors();
  const lines = diagnostics(result.stdout, "no-raw-colors")
    .map((line) => line.split("/src/mobile/")[1]?.split(":").slice(0, 2).join(":"))
    .sort();
  expect(lines).toEqual([
    "badge.tsx:2",
    "badge.tsx:4",
    "badge.tsx:5",
    "badge.tsx:6",
    "badge.tsx:6",
    "colors.ts:1",
    "colors.ts:2",
  ]);
  expect(result.stdout).toMatch(/each product shows the same screen in its own colors/);
});

const themedPhoneColors = lint.packages({
  "src/mobile/badge.tsx": [
    'import { Text, TextInput, View } from "react-native";',
    'import { useCSSVariable } from "uniwind";',
    "export const Badge = () => {",
    '  const quiet = useCSSVariable("--color-muted-foreground");',
    "  return (",
    '    <View className="bg-primary/10 border border-border">',
    '      <Text className="text-primary-foreground">#1 on the list</Text>',
    '      <TextInput placeholderTextColor={typeof quiet === "string" ? quiet : undefined} />',
    "    </View>",
    "  );",
    "};",
  ].join("\n"),
});

test("shared phone code passes when it takes colors from the theme tokens", () => {
  const result = themedPhoneColors();
  expect(result.stdout).toBe("");
});

test("only the Apple and Google logos may draw raw colors, so the buttons around them take theme tokens", () => {
  const config = JSON.parse(
    readFileSync(new URL("../../.oxlintrc.json", import.meta.url), "utf8"),
  ) as { overrides: { files: string[]; rules: Record<string, unknown> }[] };
  const exempt = (rule: string) =>
    config.overrides.filter(({ rules }) => rules[rule] === "off").flatMap(({ files }) => files);
  const logos = [
    "packages/ui/src/mobile/brand-logos.tsx",
    "packages/ui/src/ui/shadcn/{apple,appleDark,google,googleWordmark}.tsx",
  ];
  expect(exempt("ui-rules/no-raw-colors")).toEqual(logos);
  expect(exempt("shadcn/no-raw-colors")).toEqual(logos);
});

const labelledIconButtons = lint.apps({
  "web/src/features/toolbar.tsx": [
    'import { Button } from "@quintal/ui/web";',
    'import { SidebarTrigger } from "@quintal/ui/shadcn/sidebar";',
    "export const Toolbar = () => (",
    "  <div>",
    '    <Button size="icon-sm" aria-label="Search" title="Search">S</Button>',
    '    <Button variant="ghost" size="icon">',
    '      <span className="sr-only">Close</span>',
    "    </Button>",
    "    <SidebarTrigger />",
    "  </div>",
    ");",
  ].join("\n"),
});

test("web UI fails on icon-only buttons labelled any way but IconButton", () => {
  const result = labelledIconButtons();
  const lines = diagnostics(result.stdout, "icon-buttons").map((line) =>
    line.split("/features/")[1]?.split(":").slice(0, 2).join(":"),
  );
  expect(lines).toEqual(["toolbar.tsx:5", "toolbar.tsx:6", "toolbar.tsx:9"]);
  expect(result.stdout).toMatch(/IconButton from @quintal\/ui\/web/);
});

const iconButton = lint.packages({
  "src/web/toolbar.tsx": [
    'import { Button, IconButton } from "@quintal/ui/web";',
    "export const Toolbar = () => (",
    "  <div>",
    '    <IconButton label="Search" size="icon-xs">S</IconButton>',
    '    <Button size="sm">Save</Button>',
    "  </div>",
    ");",
  ].join("\n"),
});

test("web UI passes with IconButton and buttons that carry text", () => {
  const result = iconButton();
  expect(result.stdout).toBe("");
});

const dialogCancel = lint.apps({
  "web/src/features/list-form.tsx": [
    'import { Button } from "@quintal/ui/web";',
    'import { DialogFooter } from "../ui/dialog.tsx";',
    "export const ListFooter = ({ t, onDone }: { t: (key: string) => string; onDone: () => void }) => (",
    "  <DialogFooter>",
    '    <Button type="button" variant="ghost" onClick={onDone}>',
    '      {t("list.cancel")}',
    "    </Button>",
    '    <Button type="submit">{t("list.save")}</Button>',
    "  </DialogFooter>",
    ");",
    "export const ItemFooter = () => (",
    "  <DialogFooter>",
    "    <div>",
    '      <Button type="button">Cancelar</Button>',
    "    </div>",
    "  </DialogFooter>",
    ");",
  ].join("\n"),
});

test("web UI fails on a Cancel button in a dialog footer, whose × already closes it", () => {
  const result = dialogCancel();
  const lines = diagnostics(result.stdout, "no-dialog-cancel").map((line) =>
    line.split("/features/")[1]?.split(":").slice(0, 2).join(":"),
  );
  expect(lines).toEqual(["list-form.tsx:6", "list-form.tsx:14"]);
  expect(result.stdout).toMatch(/Delete the Cancel button and keep the button that saves/);
});

const inlineCancel = lint.apps({
  "web/src/features/list-form.tsx": [
    'import { Button } from "@quintal/ui/web";',
    'import { Confirm } from "../ui/confirm.tsx";',
    'import { DialogFooter } from "../ui/dialog.tsx";',
    "export const Footer = ({ t, onDone }: { t: (key: string) => string; onDone: () => void }) => (",
    "  <>",
    "    <DialogFooter>",
    '      <Confirm open={false} cancel={t("list.cancel")} onConfirm={onDone} />',
    '      <Button type="submit">{t("list.save")}</Button>',
    "    </DialogFooter>",
    '    <div className="flex gap-2">',
    '      <Button type="button" onClick={onDone}>{t("list.cancel")}</Button>',
    "    </div>",
    "  </>",
    ");",
  ].join("\n"),
});

test("web UI passes with Cancel on inline forms and confirmations, and a footer that saves", () => {
  const result = inlineCancel();
  expect(result.stdout).toBe("");
});

const cancelSheet = (cancel: string, from: string) =>
  [
    `import { Button, Sheet } from "${from}";`,
    "export const Picker = ({ t, close }: { t: (key: string) => string; close: () => void }) => (",
    '  <Sheet open title="Date" closeLabel={t("picker.close")} onClose={close}>',
    `    <Button kind="secondary" label=${cancel} onPress={close} />`,
    '    <Button label={t("picker.done")} onPress={close} />',
    "  </Sheet>",
    ");",
  ].join("\n");

const appSheetCancel = lint.apps({
  "mobile/src/ui/date-picker.tsx": cancelSheet('{t("picker.cancel")}', "./index.ts"),
  "mobile/src/features/due/screen.tsx": cancelSheet('"Cancelar"', "../../ui/index.ts"),
});

const sharedSheetCancel = lint.packages({
  "src/mobile/date-picker.tsx": cancelSheet('"Cancel"', "./sheet.tsx"),
});

test("a phone sheet fails on a Cancel button, since its × already closes it, in phone apps and the shared phone UI", () => {
  const apps = appSheetCancel();
  expect(diagnostics(apps.stdout, "no-dialog-cancel"), apps.stdout).toHaveLength(2);
  expect(apps.stdout).toMatch(/or a phone Sheet, has no Cancel button/);
  const shared = sharedSheetCancel();
  expect(diagnostics(shared.stdout, "no-dialog-cancel"), shared.stdout).toHaveLength(1);
});

const sheetWithoutCancel = lint.apps({
  "mobile/src/ui/date-picker.tsx": [
    'import { Alert } from "react-native";',
    'import { Button, IconButton, Sheet } from "./index.ts";',
    "export const Picker = ({ t, close }: { t: (key: string) => string; close: () => void }) => (",
    "  <>",
    '    <Sheet open title="Date" closeLabel={t("picker.close")} onClose={close}>',
    '      <Button label={t("picker.done")} onPress={close} />',
    "    </Sheet>",
    '    <IconButton icon="close" label={t("list.cancel")} onPress={close} />',
    "  </>",
    ");",
    "export const ask = (t: (key: string) => string) =>",
    '  Alert.alert("Delete?", undefined, [{ text: t("list.cancel"), style: "cancel" }]);',
  ].join("\n"),
});

test("phone UI passes with a sheet that closes with its × and saves with Done, and Cancel outside sheets", () => {
  const result = sheetWithoutCancel();
  expect(diagnostics(result.stdout, "no-dialog-cancel"), result.stdout).toEqual([]);
});

const autofocusedFields = lint.apps({
  "mobile/src/features/new-list/screen.tsx": [
    'import { FormScreen, Sheet, TextField } from "../../ui/index.ts";',
    "export const NewList = () => (",
    "  <FormScreen>",
    '    <TextField label="Name" value="" onChange={() => undefined} autoFocus />',
    "  </FormScreen>",
    ");",
    'const Step = () => <TextField label="Code" value="" onChange={() => undefined} autoFocus />;',
    "export const TwoStep = () => <FormScreen><Step /></FormScreen>;",
    "export const Rename = () => (",
    '  <Sheet open title="Rename" closeLabel="Close" onClose={() => undefined}>',
    "    <>",
    '      <TextField label="Name" value="" onChange={() => undefined} autoFocus />',
    "    </>",
    "  </Sheet>",
    ");",
  ].join("\n"),
});

test("phone forms and sheets fail on a field that focuses when they open", () => {
  const result = autofocusedFields();
  const lines = diagnostics(result.stdout, "no-form-autofocus").map((line) =>
    line.split("/features/")[1]?.split(":").slice(0, 2).join(":"),
  );
  expect(lines).toEqual([
    "new-list/screen.tsx:4",
    "new-list/screen.tsx:7",
    "new-list/screen.tsx:12",
  ]);
  expect(result.stdout).toMatch(/Remove autoFocus and let people tap the field they want/);
});

const searchAutofocus = lint.apps({
  "mobile/src/features/search/screen.tsx": [
    'import { ListScreen, TextField } from "../../ui/index.ts";',
    "export const Search = () => (",
    "  <ListScreen",
    "    entries={[]}",
    "    keyOf={String}",
    "    render={() => <></>}",
    '    header={<TextField label="Search" value="" onChange={() => undefined} autoFocus />}',
    "  />",
    ");",
  ].join("\n"),
  "mobile/src/features/new-list/screen.tsx": [
    'import { FormScreen, TextField } from "../../ui/index.ts";',
    "export const NewList = () => (",
    "  <FormScreen>",
    '    <TextField label="Name" value="" onChange={() => undefined} />',
    "  </FormScreen>",
    ");",
  ].join("\n"),
});

test("phone forms pass without autoFocus, and a search field first on its screen keeps it", () => {
  const result = searchAutofocus();
  expect(result.stdout).toBe("");
});

const pillControls = lint.apps({
  "mobile/src/ui/chip.tsx": [
    'import { Pressable, View } from "react-native";',
    "export const Chip = ({ on }: { on: boolean }) => (",
    '  <Pressable className="min-h-9 rounded-full px-4" onPress={() => undefined} />',
    ");",
    "export const Toggle = ({ on }: { on: boolean }) => (",
    '  <Pressable className={`size-10 rounded-full ${on ? "bg-primary" : ""}`} onPress={() => undefined} />',
    ");",
  ].join("\n"),
});

const themedControls = lint.apps({
  "mobile/src/ui/chip.tsx": [
    'import { Pressable, View } from "react-native";',
    "export const Chip = () => (",
    '  <Pressable className="min-h-9 rounded-4xl px-4" onPress={() => undefined}>',
    '    <View className="size-7 rounded-full bg-primary" />',
    "  </Pressable>",
    ");",
  ].join("\n"),
});

test("a phone control fails on a pill shape, and passes with the theme's rounded-4xl and a round dot inside", () => {
  const planted = pillControls();
  expect(diagnostics(planted.stdout, "no-pill-controls")).toHaveLength(2);
  expect(planted.stdout).toMatch(/write rounded-4xl/);

  const corrected = themedControls();
  expect(diagnostics(corrected.stdout, "no-pill-controls")).toEqual([]);
});
