import { cn } from "cn";
import type { ReactNode } from "react";
import type { Token, TokenKind } from "./highlight.ts";
import type { Span } from "./patch.pure.ts";

export type LineTone = "same" | "added" | "removed" | "celadon" | "amber" | "ink" | "empty";

const backgrounds: Record<LineTone, string> = {
  same: "",
  added: "bg-added-soft",
  removed: "bg-removed-soft",
  celadon: "bg-celadon-mark",
  amber: "bg-amber-mark",
  ink: "bg-pick",
  empty: "bg-sunk",
};

const signs: Partial<Record<LineTone, string>> = { added: "+", removed: "-" };

export function CodeLine({
  number,
  tone,
  change,
  tokens,
  text,
  mark,
  scrolls,
  lineRef,
}: {
  number: number | null;
  tone: LineTone;
  change?: "same" | "added" | "removed";
  tokens?: readonly Token[] | undefined;
  text: string;
  mark?: Span | undefined;
  scrolls?: boolean;
  lineRef?: ((element: HTMLElement | null) => void) | undefined;
}) {
  return (
    <div
      ref={lineRef}
      data-line={number ?? undefined}
      data-tone={tone}
      className={cn(
        "flex min-h-5 font-mono text-xs leading-5 wide:min-h-[22px] wide:text-sm wide:leading-[22px]",
        scrolls && "bg-paper",
        backgrounds[tone],
      )}
    >
      <span
        aria-hidden="true"
        className={cn("flex shrink-0 select-none", scrolls && "sticky left-0 bg-inherit")}
      >
        <span className="w-11 pr-2 text-right text-muted-foreground/80 tabular-nums">{number}</span>
        {change ? (
          <span
            className={cn(
              "w-4 text-center",
              change === "added" && "text-added",
              change === "removed" && "text-removed",
            )}
          >
            {signs[change]}
          </span>
        ) : null}
      </span>
      <code
        className={
          scrolls ? "pr-3 whitespace-pre" : "flex-1 pr-3 wrap-anywhere whitespace-pre-wrap"
        }
      >
        <LineText text={text} tokens={tokens} mark={mark} removed={change === "removed"} />
      </code>
    </div>
  );
}

const colors: Record<TokenKind, string | undefined> = {
  plain: undefined,
  keyword: "text-syntax-keyword",
  string: "text-syntax-string",
  function: "text-syntax-function",
  constant: "text-syntax-constant",
  comment: "text-syntax-comment",
};

function LineText({
  text,
  tokens,
  mark,
  removed,
}: {
  text: string;
  tokens?: readonly Token[] | undefined;
  mark?: Span | undefined;
  removed: boolean;
}): ReactNode {
  const parts = tokens ?? [{ text, kind: "plain" as const }];
  if (!mark || mark.from >= mark.to) return parts.map(paint);
  const marked = cutTokens(parts, mark.from, mark.to);
  return (
    <>
      {cutTokens(parts, 0, mark.from).map(paint)}
      <span className={cn("rounded-xs", removed ? "bg-removed-mark" : "bg-added-mark")}>
        {marked.map(paint)}
      </span>
      {cutTokens(parts, mark.to, text.length).map(paint)}
    </>
  );
}

function paint({ text, kind }: Token, index: number) {
  return (
    <span key={index} className={colors[kind]}>
      {text}
    </span>
  );
}

function cutTokens(tokens: readonly Token[], from: number, to: number): Token[] {
  const cut: Token[] = [];
  let at = 0;
  for (const { text, kind } of tokens) {
    const part = text.slice(Math.max(0, from - at), Math.max(0, to - at));
    if (part) cut.push({ text: part, kind });
    at += text.length;
  }
  return cut;
}
