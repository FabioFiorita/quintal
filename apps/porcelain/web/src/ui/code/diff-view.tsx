import {
  linesOf,
  longestLine,
  sectionsOf,
  sideBySide,
  splitAfter,
  type DiffRow,
  type Hunk,
  type ChangeSide,
  type Span,
  type SplitRow,
  type Token,
} from "@porcelain/contracts/rules";
import { cn } from "cn";
import { Fragment, useState, type ReactNode } from "react";
import { center } from "../reveal.ts";
import type { Choosing } from "./choose-lines.ts";
import { CitationNote, isCited, type CitedLines } from "./citation.tsx";
import { CodeLine, type LineChoice, type LineTone } from "./line.tsx";
import { HalfScrollbars, Halves, SideScroll } from "./side-scroll.tsx";

export type DiffLayout = "unified" | "split";

type Lines = readonly (readonly Token[])[] | null;

const around = 3;

export interface LineNotes {
  readonly choosing: Choosing;
  readonly canChoose: (row: DiffRow) => boolean;
  readonly label: (line: number) => string;
  readonly shown: readonly Span[];
  readonly under: (row: DiffRow) => ReactNode;
}

export function DiffView({
  hunks,
  after,
  beforeTokens,
  afterTokens,
  layout,
  cited,
  gapLabel,
  notes,
}: {
  hunks: readonly Hunk[];
  after: string | null;
  beforeTokens: Lines;
  afterTokens: Lines;
  layout: DiffLayout;
  cited?: CitedLines | undefined;
  gapLabel: (lines: number) => string;
  notes?: LineNotes | undefined;
}) {
  const [opened, setOpened] = useState<readonly Span[]>([]);
  const revealed = [
    ...opened,
    ...(cited && !cited.side
      ? [{ from: cited.startLine - around, to: cited.endLine + around }]
      : []),
    ...(notes?.shown.map(({ from, to }) => ({ from: from - around, to: to + around })) ?? []),
  ];
  const sections = sectionsOf(hunks, after === null ? null : linesOf(after), revealed);
  const firstRows = sections.find((section) => section.kind === "rows");
  const code = sections.map((section) =>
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
        notes={notes}
        reachable={section === firstRows}
      />
    ),
  );
  return (
    <div
      data-diff=""
      className={cn(layout === "unified" && "pb-6", notes?.choosing.dragging && "select-none")}
    >
      {layout === "unified" ? (
        code
      ) : (
        <SideScroll columns={longestLine(sections)}>
          {code}
          <HalfScrollbars />
        </SideScroll>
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
  notes: LineNotes | undefined;
  reachable: boolean;
}

const isChosen = ({ choosing: { chosen } }: LineNotes, row: DiffRow) => {
  const line = chosen && row[chosen.side];
  return Boolean(line && line >= chosen.startLine && line <= chosen.endLine);
};

export function choiceOf(
  notes: LineNotes,
  row: DiffRow,
  number: number | null,
  reachable: boolean,
): LineChoice | undefined {
  if (!notes.canChoose(row) || number === null) return undefined;
  const { choosing, label } = notes;
  return {
    label: label(number),
    chosen: isChosen(notes, row),
    reachable,
    onPress: (event) => choosing.press(row, event),
    onClick: (event) => choosing.click(row, event),
    onPass: () => choosing.pass(row),
  };
}

function Rows({ rows, layout, cited, beforeTokens, afterTokens, notes, reachable }: RowsProps) {
  const citedSide = cited?.side ?? "after";
  const line = (row: DiffRow | undefined, side: ChangeSide) => {
    if (!row) return <CodeLine number={null} text="" tone="empty" change="same" scrolls />;
    const number = side === "before" ? row.before : row.after;
    const tokens = side === "before" ? beforeTokens : afterTokens;
    const highlighted = side === citedSide && isCited(cited, number);
    return (
      <CodeLine
        number={number}
        text={row.text}
        tokens={number === null ? undefined : tokens?.[number - 1]}
        mark={highlighted ? undefined : row.mark}
        change={row.kind}
        tone={highlighted && cited ? cited.tone : (row.kind satisfies LineTone)}
        scrolls={layout === "split"}
        choice={notes && choiceOf(notes, row, number, reachable && row === rows[0])}
        lineRef={highlighted && cited?.startLine === number ? center : undefined}
      />
    );
  };
  const citedAt = (row: DiffRow | undefined) =>
    cited !== undefined && row !== undefined && row[citedSide] === cited.endLine;
  const under = (row: DiffRow | undefined) => (row && notes ? notes.under(row) : null);
  if (layout === "unified") {
    return rows.map((row) => (
      <Fragment key={`${row.before} ${row.after}`}>
        {line(row, row.kind === "removed" ? "before" : "after")}
        {cited && citedAt(row) ? <CitationNote note={cited.note} /> : null}
        {under(row)}
      </Fragment>
    ));
  }
  const ends = ([left, right]: SplitRow) =>
    citedAt(left) || citedAt(right) || Boolean(under(left)) || Boolean(under(right));
  return splitAfter(sideBySide(rows), ends).map((pairs) => {
    const [first] = pairs;
    const [left, right] = pairs.at(-1) ?? [];
    return (
      <Fragment key={`${first?.[0]?.before} ${first?.[1]?.after}`}>
        <Halves
          left={pairs.map(([left], at) => (
            <Fragment key={at}>{line(left, "before")}</Fragment>
          ))}
          right={pairs.map(([, right], at) => (
            <Fragment key={at}>{line(right, "after")}</Fragment>
          ))}
        />
        {cited && (citedAt(left) || citedAt(right)) ? <CitationNote note={cited.note} /> : null}
        {left === right ? null : under(left)}
        {under(right)}
      </Fragment>
    );
  });
}
