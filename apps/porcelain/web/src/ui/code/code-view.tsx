import { Fragment } from "react";
import { CitationNote, isCited, type CitedLines } from "./citation.tsx";
import { CodeLine } from "./line.tsx";
import { linesOf, type Token } from "@porcelain/contracts/rules";
import { center } from "../reveal.ts";

const linesPerBlock = 100;

export function CodeView({
  code,
  tokens,
  cited,
}: {
  code: string;
  tokens: readonly (readonly Token[])[] | null;
  cited?: CitedLines | undefined;
}) {
  const lines = linesOf(code);
  const blocks = Array.from({ length: Math.ceil(lines.length / linesPerBlock) }, (_, block) => ({
    first: block * linesPerBlock,
    lines: lines.slice(block * linesPerBlock, (block + 1) * linesPerBlock),
  }));
  return (
    <div className="py-2">
      {blocks.map(({ first, lines: block }) => (
        <div key={first} className="[contain-intrinsic-size:auto_2100px] [content-visibility:auto]">
          {block.map((text, index) => {
            const number = first + index + 1;
            return (
              <Fragment key={number}>
                <CodeLine
                  number={number}
                  text={text}
                  tokens={tokens?.[number - 1]}
                  tone={cited && isCited(cited, number) ? cited.tone : "same"}
                  lineRef={cited?.startLine === number ? center : undefined}
                />
                {cited?.endLine === number ? <CitationNote {...cited} /> : null}
              </Fragment>
            );
          })}
        </div>
      ))}
    </div>
  );
}
