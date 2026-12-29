import { lineWords, type LinesTarget } from "@porcelain/client";
import {
  CodeBlock,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@quintal/ui/shadcn/code-block";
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
  return (lines: Parameters<typeof lineWords>[1]) => lineWords(t, lines);
}
