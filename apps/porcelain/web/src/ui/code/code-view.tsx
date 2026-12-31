import { cn } from "cn";
import { Fragment } from "react";
import { CitationNote, isCited, type CitedLines } from "./citation.tsx";
import { CodeLine } from "./line.tsx";
import { choiceOf, type LineNotes } from "./diff-view.tsx";
import { linesOf, type DiffRow, type Token } from "@porcelain/contracts/rules";
import { center } from "../reveal.ts";

const linesPerBlock = 100;

export function CodeView({
  code,
  tokens,
  cited,
  notes,
}: {
  code: string;
  tokens: readonly (readonly Token[])[] | null;
  cited?: CitedLines | undefined;
  notes?: LineNotes | undefined;
}) {
  const lines = linesOf(code);
  const blocks = Array.from({ length: Math.ceil(lines.length / linesPerBlock) }, (_, block) => ({
    first: block * linesPerBlock,
    lines: lines.slice(block * linesPerBlock, (block + 1) * linesPerBlock),
  }));
  return (
    <div data-diff="" className={cn("py-2", notes?.choosing.dragging && "select-none")}>
      {blocks.map(({ first, lines: block }) => (
        <div key={first} className="[contain-intrinsic-size:auto_2100px] [content-visibility:auto]">
          {block.map((text, index) => {
            const number = first + index + 1;
            const row: DiffRow = { kind: "same", before: number, after: number, text };
            return (
              <Fragment key={number}>
                <CodeLine
                  number={number}
                  text={text}
                  tokens={tokens?.[number - 1]}
                  tone={cited && isCited(cited, number) ? cited.tone : "same"}
                  choice={notes && choiceOf(notes, row, number, number === 1)}
                  lineRef={cited?.startLine === number ? center : undefined}
                />
                {cited?.endLine === number ? <CitationNote note={cited.note} /> : null}
                {notes?.under(row)}
              </Fragment>
            );
          })}
        </div>
      ))}
    </div>
  );
}
