import { cn } from "cn";

export interface CitedLines {
  readonly startLine: number;
  readonly endLine: number;
  readonly note: string;
  readonly tone: "celadon" | "amber" | "ink";
}

export const isCited = (cited: CitedLines | undefined, line: number | null) =>
  cited !== undefined && line !== null && line >= cited.startLine && line <= cited.endLine;

export const center = (element: HTMLElement | null) => element?.scrollIntoView({ block: "center" });

export function CitationNote({ note, tone }: Pick<CitedLines, "note" | "tone">) {
  if (note === "") return null;
  return (
    <p
      className={cn(
        "border-y py-2.5 pr-4 pl-15 text-sm text-pretty",
        tone === "celadon" && "border-celadon/30 bg-celadon-soft",
        tone === "amber" && "border-amber/30 bg-amber-soft",
        tone === "ink" && "bg-sunk",
      )}
    >
      {note}
    </p>
  );
}
