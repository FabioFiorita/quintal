export const uiMessages = {
  dashes:
    "Interface copy has no em dashes and no spaced hyphens or en dashes used as dashes (ui-review, unslop 13): they read as machine-written. End the sentence or use a comma. A lone — for an empty value and an unspaced range such as 1–3 are fine.",
  middleDots:
    'Interface copy never chains facts with a middle dot "·" (ui-review, U6): the owner said rows like "08:00 · 1 pill · Losartana" feel machine-written, and a designed app gives each fact a place of its own. The browser tab title is the one exception the owner kept ("Privacy · Tastik"), so text inside <title> or the title a site page hands its Layout passes. Put each fact in its own slot of the row (a second line, a trailing value, a quieter weight or colour), separate links with spacing, or, where the facts read as a sentence, write the sentence with a plain word or a comma. Another glyph in the same role (•, |, –, /) is the same problem.',
  semicolons:
    "Interface copy keeps one idea per sentence (ui-review, unslop 28): a semicolon joins two sentences into one that people have to untangle. End the first sentence with a period and start the second on its own.",
  curlyApostrophes:
    "Interface copy writes an apostrophe as ', like the rest of the wording. A page that mixes ' and ’ looks careless, and a search for a sentence misses half of them.",
  genericLabels:
    'A link or button says where it goes or what it does (ui-review, U22): "Learn more", "Submit" and "OK" make people read around them, and a screen reader lists links by their names alone. Name the destination or the result, such as "Read the privacy policy" or "Save password".',
  aiVocabulary:
    'Interface copy uses plain words (ui-review, unslop 7): words like "seamless", "elevate" and "unlock" read as machine-written and say nothing a person can check. Use the plain word, or say what the thing does.',
  labelArrows:
    "A link or button label has no trailing arrow (ui-review, U21): the words already say where it goes, and a screen reader reads the glyph aloud. Delete the arrow. Use ↗ only for a link that leaves the site.",
  eyebrows:
    "No eyebrow labels in product UI (ui-review, U1): small uppercase letter-spaced text above a heading repeats what the heading already says. Delete it and let the heading name the section.",
  pulse:
    "animate-pulse is for loading skeletons only (ui-review, U10): a pulsing dot or badge claims live state, and people watch it for a change that never comes. Use the shadcn Skeleton while something loads, or show the state as text bound to real data.",
  reducedMotion:
    "An app that defines its own animations turns them off for people who ask their system to reduce motion (ui-review, motion): motion can make them feel sick. Keep the base rule that applies motion-reduce:animate-none! and motion-reduce:transition-none! to every element in the Tailwind entry.",
  edgeStripes:
    "No accent stripe on one side of a card, row or panel (ui-review, U24): it looks like it means something and encodes nothing, and its straight edge fights the preset's rounded corners. Use the container's own border, a neutral background, or an alert component when it marks a real state.",
  iconButtons:
    "Make an icon-only button with IconButton from @quintal/ui/web, the one way web screens label icon buttons: it names the button for screen readers and shows the same words in a tooltip that never catches the click in WebKit. A Button sized as an icon with a title or an sr-only span, or shadcn's SidebarTrigger with its English name, labels it a second way. Write <IconButton label={...}>, and inside a menu or dialog trigger pass render={<IconButton label={...} />}.",
  dialogCancel:
    "A dialog or side panel footer, or a phone Sheet, has no Cancel button (ui-review, consistency): the × in its header, Esc, a click outside or the system back gesture already close it without saving, so Cancel is a second control for the same thing. Delete the Cancel button and keep the button that saves. Inline forms and confirmations without a × keep their Cancel outside DialogFooter and Sheet, and native alerts keep theirs.",
  pillControls:
    "A phone control takes its corners from the product's theme: write rounded-4xl, which Tastik maps to its crisp --radius and Capshug keeps as a capsule, so one shared component fits both products as the owner asked. rounded-full makes every product a pill. A dot, tick circle or avatar inside the control keeps rounded-full on its own View.",
  formAutoFocus:
    "A phone form or sheet opens with no field focused: on iOS the keyboard scrolls the focused field to the top while the sheet is still opening, and the controls above it slide under the translucent header. Remove autoFocus and let people tap the field they want. A search screen whose field is the first thing on screen keeps it.",
  rawColors:
    'Shared phone screens take every color from the product\'s theme tokens, so each product shows the same screen in its own colors. A color written in shared code would show in every product. Use a token class such as text-primary or bg-destructive, or read a token with useCSSVariable("--color-muted-foreground") inside @quintal/ui/mobile.',
} as const;

export type UiProblem = keyof typeof uiMessages;

const dash = /—|\s[-–]\s/;
const loneDash = /^\s*—\s*$/;

export function hasDash(text: string): boolean {
  return dash.test(text) && !loneDash.test(text);
}

const middleDot = /·|&middot;|&#0*183;|&#x0*b7;|\\u0*b7|\\u\{0*b7\}|\\xb7/i;

export function hasMiddleDot(text: string): boolean {
  return middleDot.test(text);
}

const titleElement = /<title\b[^>]*>[\s\S]*?(?:<\/title>|$)/gi;

/** The text with every <title> element removed, an unclosed one up to the end. */
export function withoutTitles(text: string): string {
  return text.replace(titleElement, "");
}

/** True when the text leaves a <title> element open, so what follows is the title. */
export function opensTitle(text: string): boolean {
  const lower = text.toLowerCase();
  return lower.lastIndexOf("<title") > lower.lastIndexOf("</title");
}

export function hasSemicolon(text: string): boolean {
  return /;\s/.test(text);
}

export function hasCurlyApostrophe(text: string): boolean {
  return text.includes("’");
}

const genericLabels = new Set([
  "click here",
  "click",
  "learn more",
  "read more",
  "more info",
  "submit",
  "ok",
  "go",
  "clique aqui",
  "saiba mais",
  "leia mais",
  "mais informações",
  "enviar",
  "ir",
]);

export function isGenericLabel(text: string): boolean {
  const label = text
    .replace(/(?:→|->|›|»|\.{3}|…|[.!:])\s*$/u, "")
    .trim()
    .toLowerCase();
  return genericLabels.has(label);
}

const aiVocabulary =
  /\b(?:crucial|delv(?:e|es|ing)|enhanc(?:e|es|ed|ing|ement)|seamless(?:ly)?|showcas(?:e|es|ed|ing)|pivotal|vibrant|landscape|testament|elevat(?:e|es|ed|ing)|unlock(?:s|ed|ing)?|empower(?:s|ed|ing)?|leverag(?:e|es|ed|ing)|utiliz(?:e|es|ed|ing)|effortless(?:ly)?|streamlin(?:e|es|ed|ing)|supercharg(?:e|es|ed|ing)|revolutioniz(?:e|es|ed|ing)|game-changer|cutting-edge|paradigm|synergy|alavanc\p{L}*|potencializ\p{L}*|impulsion\p{L}*|aprimor\p{L}*|desbloque\p{L}*|revolucion\p{L}*|sem esforço|sem complicaç\p{L}*|vibrante)\b/iu;

export function hasAiVocabulary(text: string): boolean {
  return aiVocabulary.test(text);
}

export function hasTrailingArrow(text: string): boolean {
  return /(?:→|->|⟶|⇒)\s*$/.test(text);
}

export function hasMarkupArrow(line: string): boolean {
  return /(?:→|⟶|⇒)\s*(?:<|$)/.test(line);
}

const classTokens = (text: string) =>
  text.split(/[\s"'`{}]+/).map((token) => token.split(":").at(-1));

export function classProblems(text: string): UiProblem[] {
  const tokens = classTokens(text);
  const problems: UiProblem[] = [];
  if (
    tokens.includes("uppercase") &&
    tokens.some((token) => /^tracking-(?:wide|wider|widest|\[(?!-)[^\]]+\])$/.test(token ?? ""))
  )
    problems.push("eyebrows");
  if (tokens.some((token) => token === "animate-pulse")) problems.push("pulse");
  if (
    tokens.some(
      (token) =>
        /^border-[lrse]-(?:[2-9]|\d{2,}|\[[^\]]+\])$/.test(token ?? "") ||
        /^shadow-\[inset_-?(?:[2-9]|\d{2,})px_0(?:px)?_/.test(token ?? ""),
    )
  )
    problems.push("edgeStripes");
  return problems;
}

const hexColor = /#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})\b/i;
const colorFunction = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;
const blackOrWhiteClass =
  /^(?:bg|text|border|ring|fill|stroke|outline|decoration|divide|placeholder|shadow|accent|caret)-(?:white|black)(?:\/\d+)?$/;

export function hasRawColor(text: string): boolean {
  return (
    hexColor.test(text) ||
    colorFunction.test(text) ||
    classTokens(text).some((token) => blackOrWhiteClass.test(token ?? ""))
  );
}
