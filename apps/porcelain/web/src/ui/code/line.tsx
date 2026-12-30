import { cn } from "cn";
import type { KeyboardEvent, MouseEvent, PointerEvent, ReactNode } from "react";
import { cutTokens, type Span, type Token, type TokenKind } from "@porcelain/contracts/rules";
import { PlusIcon } from "../icons.ts";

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

export interface LineChoice {
  readonly label: string;
  readonly chosen: boolean;
  readonly reachable: boolean;
  readonly onPress: (event: PointerEvent) => void;
  readonly onClick: (event: MouseEvent) => void;
  readonly onPass: () => void;
}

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
  choice,
}: {
  number: number | null;
  tone: LineTone;
  change?: "same" | "added" | "removed";
  tokens?: readonly Token[] | undefined;
  text: string;
  mark?: Span | undefined;
  scrolls?: boolean;
  lineRef?: ((element: HTMLElement | null) => void) | undefined;
  choice?: LineChoice | undefined;
}) {
  return (
    <div
      ref={lineRef}
      data-line={number ?? undefined}
      data-tone={tone}
      onPointerEnter={choice?.onPass}
      className={cn(
        "group/line flex min-h-5 font-mono text-xs leading-5 wide:min-h-[21px] wide:text-code",
        scrolls && "bg-paper",
        choice?.chosen ? "bg-celadon-mark" : backgrounds[tone],
      )}
    >
      <span className={cn("flex shrink-0 select-none", scrolls && "sticky left-0 bg-inherit")}>
        {choice ? (
          <LineNumber number={number} choice={choice} />
        ) : (
          <span
            aria-hidden="true"
            className="w-11 pr-2 text-right text-muted-foreground/80 tabular-nums"
          >
            {number}
          </span>
        )}
        {change ? (
          <span
            aria-hidden="true"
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

const LineNumber = ({ number, choice }: { number: number | null; choice: LineChoice }) => (
  <button
    type="button"
    data-line-number
    tabIndex={choice.reachable ? 0 : -1}
    aria-label={choice.label}
    aria-pressed={choice.chosen}
    onPointerDown={choice.onPress}
    onClick={choice.onClick}
    onKeyDown={moveBetweenLines}
    className={cn(
      "relative flex w-11 cursor-pointer items-start justify-end pr-2 text-muted-foreground/80 tabular-nums outline-offset-[-2px] group-hover/line:text-foreground focus-visible:outline-2",
      choice.chosen && "font-semibold text-celadon-ink",
    )}
  >
    <PlusIcon
      aria-hidden="true"
      strokeWidth={3}
      className="absolute top-0.5 left-0.5 size-4 rounded-sm bg-celadon-ink p-0.5 text-paper opacity-0 pointer-fine:group-hover/line:opacity-100"
    />
    {number}
  </button>
);

const colors: Record<TokenKind, string | undefined> = {
  plain: undefined,
  keyword: "text-syntax-keyword",
  string: "text-syntax-string",
  function: "text-syntax-function",
  constant: "text-syntax-constant",
  comment: "text-syntax-comment",
};

export function LineText({
  text,
  tokens,
  mark,
  removed,
}: {
  text: string;
  tokens?: readonly Token[] | undefined;
  mark?: Span | undefined;
  removed?: boolean;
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

function moveBetweenLines(event: KeyboardEvent<HTMLElement>) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  const diff = event.currentTarget.closest("[data-diff]");
  if (!step || !diff) return;
  const numbers = [...diff.querySelectorAll<HTMLElement>("[data-line-number]")];
  event.preventDefault();
  numbers[numbers.indexOf(event.currentTarget) + step]?.focus();
}
