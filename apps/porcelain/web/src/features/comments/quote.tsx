import type { LinesTarget } from "@porcelain/client";
import {
  CodeBlock,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@quintal/ui/shadcn/code-block";
import { lineRange } from "@porcelain/contracts";
import { useLanguage } from "@/language.tsx";

export function QuotedLines({ target, title }: { target: LinesTarget; title: string }) {
  const { excerpt, startLine } = target;
  return (
    <CodeBlock size="sm">
      <CodeBlockHeader>
        <CodeBlockTitle>{title}</CodeBlockTitle>
      </CodeBlockHeader>
      <CodeBlockContent wrap lineNumbers startLine={startLine} className="max-h-48">
        {excerpt}
      </CodeBlockContent>
    </CodeBlock>
  );
}

export function useLineWords() {
  const { t } = useLanguage();
  return ({ side, ...range }: Pick<LinesTarget, "side" | "startLine" | "endLine">) => {
    const many = range.startLine === range.endLine ? "" : "s";
    return t(side === "before" ? `comment.about.oldLine${many}` : `comment.about.line${many}`, {
      lines: lineRange(range),
    });
  };
}
