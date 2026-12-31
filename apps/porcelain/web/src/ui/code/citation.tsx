export interface CitedLines {
  readonly startLine: number;
  readonly endLine: number;
  readonly side?: "before" | undefined;
}

export const isCited = (cited: CitedLines | undefined, line: number | null) =>
  cited !== undefined && line !== null && line >= cited.startLine && line <= cited.endLine;
