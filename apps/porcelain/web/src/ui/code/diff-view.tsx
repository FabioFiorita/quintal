import { linesOf, type MediaSide } from "@porcelain/contracts/rules";
import { Fragment, useState } from "react";
import { center, CitationNote, isCited, type CitedLines } from "./citation.tsx";
import type { Token } from "./highlight.ts";
import { CodeLine, type LineTone } from "./line.tsx";
import {
  knownLines,
  sectionsOf,
  sideBySide,
  type DiffRow,
  type Hunk,
  type Span,
} from "./patch.pure.ts";
import { useTokens } from "./use-tokens.ts";

export type DiffLayout = "unified" | "split";

type Lines = readonly (readonly Token[])[] | null;

const around = 3;

export function DiffView({
  path,
  hunks,
  before,
  after,
  layout,
  cited,
  gapLabel,
}: {
  path: string;
  hunks: readonly Hunk[];
  before: string | null;
  after: string | null;
  layout: DiffLayout;
  cited?: CitedLines | undefined;
  gapLabel: (lines: number) => string;
}) {
  const [opened, setOpened] = useState<readonly Span[]>([]);
  const beforeTokens = useTokens(path, before ?? knownLines(hunks, "before"));
  const afterTokens = useTokens(path, after ?? knownLines(hunks, "after"));
  const revealed = cited
    ? [...opened, { from: cited.startLine - around, to: cited.endLine + around }]
    : opened;
  const sections = sectionsOf(hunks, after === null ? null : linesOf(after), revealed);
  return (
    <div className="pb-6">
      {sections.map((section) =>
        section.kind === "gap" ? (
          <button
            key={`gap ${section.from}`}
            type="button"
            disabled={after === null}
            onClick={() => setOpened([...opened, section])}
            className="flex h-8 w-full items-center border-y bg-sunk pl-15 text-left text-xs text-muted-foreground transition-colors first:border-t-0 last:border-b-0 enabled:hover:bg-accent enabled:hover:text-foreground"
          >
            {gapLabel(section.to - section.from + 1)}
          </button>
        ) : (
          <Rows
            key={`rows ${section.rows[0]?.before} ${section.rows[0]?.after}`}
            rows={section.rows}
            layout={layout}
            cited={cited}
            beforeTokens={beforeTokens}
            afterTokens={afterTokens}
          />
        ),
      )}
    </div>
  );
}

interface RowsProps {
  rows: readonly DiffRow[];
  layout: DiffLayout;
  cited: CitedLines | undefined;
  beforeTokens: Lines;
  afterTokens: Lines;
}

function Rows({ rows, layout, cited, beforeTokens, afterTokens }: RowsProps) {
  const line = (row: DiffRow | undefined, side: MediaSide) => {
    if (!row) return <CodeLine number={null} text="" tone="empty" change="same" />;
    const number = side === "before" ? row.before : row.after;
    const tokens = side === "before" ? beforeTokens : afterTokens;
    const highlighted = side === "after" && isCited(cited, row.after);
    return (
      <CodeLine
        number={number}
        text={row.text}
        tokens={number === null ? undefined : tokens?.[number - 1]}
        mark={highlighted ? undefined : row.mark}
        change={row.kind}
        tone={highlighted && cited ? cited.tone : (row.kind satisfies LineTone)}
        lineRef={side === "after" && cited?.startLine === row.after ? center : undefined}
      />
    );
  };
  const note = (row: DiffRow | undefined) =>
    cited && row && row.after === cited.endLine ? <CitationNote {...cited} /> : null;
  if (layout === "unified") {
    return rows.map((row) => (
      <Fragment key={`${row.before} ${row.after}`}>
        {line(row, row.kind === "removed" ? "before" : "after")}
        {note(row)}
      </Fragment>
    ));
  }
  return sideBySide(rows).map(([left, right]) => (
    <Fragment key={`${left?.before} ${right?.after}`}>
      <div className="grid grid-cols-2 divide-x">
        {line(left, "before")}
        {line(right, "after")}
      </div>
      {note(right)}
    </Fragment>
  ));
}
