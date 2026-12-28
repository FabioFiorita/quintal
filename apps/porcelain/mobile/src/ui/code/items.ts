import { linesOf, sectionsOf, type Hunk, type Span, type Token } from "@porcelain/contracts/rules";

export interface CitedLines {
  readonly startLine: number;
  readonly endLine: number;
  readonly note: string;
  readonly tone: "celadon" | "amber" | "ink";
}

export type CodeItem =
  | {
      readonly kind: "line";
      readonly number: number | null;
      readonly change: "same" | "added" | "removed";
      readonly text: string;
      readonly cited: CitedLines["tone"] | undefined;
      readonly tokens?: readonly Token[] | undefined;
      readonly mark?: Span | undefined;
    }
  | { readonly kind: "gap"; readonly from: number; readonly to: number };

type Lines = readonly (readonly Token[])[] | null;

const around = 3;

const toneAt = (cited: CitedLines | undefined, line: number | null) =>
  cited && line !== null && line >= cited.startLine && line <= cited.endLine
    ? cited.tone
    : undefined;

export function fileItems(
  code: string,
  tokens: Lines,
  cited: CitedLines | undefined,
): readonly CodeItem[] {
  return linesOf(code).map((text, index) => ({
    kind: "line",
    number: index + 1,
    change: "same",
    text,
    cited: toneAt(cited, index + 1),
    tokens: tokens?.[index],
  }));
}

export function diffItems({
  hunks,
  after,
  opened,
  beforeTokens,
  afterTokens,
  cited,
}: {
  hunks: readonly Hunk[];
  after: string | null;
  opened: readonly Span[];
  beforeTokens: Lines;
  afterTokens: Lines;
  cited: CitedLines | undefined;
}): readonly CodeItem[] {
  const revealed = cited
    ? [...opened, { from: cited.startLine - around, to: cited.endLine + around }]
    : opened;
  return sectionsOf(hunks, after === null ? null : linesOf(after), revealed).flatMap((section) =>
    section.kind === "gap"
      ? [section]
      : section.rows.map((row): CodeItem => {
          const removed = row.kind === "removed";
          const number = removed ? row.before : row.after;
          const tone = removed ? undefined : toneAt(cited, number);
          const tokens = removed ? beforeTokens : afterTokens;
          return {
            kind: "line",
            number,
            change: row.kind,
            text: row.text,
            cited: tone,
            tokens: number === null ? undefined : tokens?.[number - 1],
            mark: tone ? undefined : row.mark,
          };
        }),
  );
}

export const firstCited = (items: readonly CodeItem[]) =>
  items.findIndex((item) => item.kind === "line" && item.cited !== undefined);
