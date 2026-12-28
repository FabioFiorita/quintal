import { Fragment } from "react";
import { CitationNote, isCited, type CitedLines } from "./citation.tsx";
import { CodeLine } from "./line.tsx";
import { linesOf } from "@porcelain/contracts/rules";
import { center } from "../reveal.ts";
import { useTokens } from "./use-tokens.ts";

const linesPerBlock = 100;

export function CodeView({
  path,
  code,
  cited,
}: {
  path: string;
  code: string;
  cited?: CitedLines | undefined;
}) {
  const tokens = useTokens(path, code);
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
