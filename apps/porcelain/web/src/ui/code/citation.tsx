export interface CitedLines {
  readonly startLine: number;
  readonly endLine: number;
  readonly note: string;
  readonly side?: "before" | undefined;
  readonly tone: "amber" | "ink";
}

export const isCited = (cited: CitedLines | undefined, line: number | null) =>
  cited !== undefined && line !== null && line >= cited.startLine && line <= cited.endLine;

export function CitationNote({ note }: Pick<CitedLines, "note">) {
  if (note === "") return null;
  return (
    <p className="border-y border-amber/30 bg-amber-soft py-2.5 pr-4 pl-15 text-sm text-pretty">
      {note}
    </p>
  );
}
