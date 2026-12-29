import { cutTokens, type Span, type Token, type TokenKind } from "@porcelain/contracts/rules";
import { Pressable, Text } from "react-native";
import type { CodeItem } from "./items.ts";

export const largestScale = 1.3;
export const longestShown = 1000;

const cites = { celadon: "bg-celadon-mark", amber: "bg-amber-mark", ink: "bg-pick" } as const;
const changes = { same: "", added: "bg-added-soft", removed: "bg-removed-soft" } as const;
const signs = { same: " ", added: "+", removed: "-" } as const;
const signColors = { same: "", added: "text-added", removed: "text-removed" } as const;

export function CodeLine({
  item,
  chosen,
  hint,
  onPress,
}: {
  item: Extract<CodeItem, { kind: "line" }>;
  chosen: boolean;
  hint: string | undefined;
  onPress: (() => void) | undefined;
}) {
  const { number, change, text, cited, tokens, mark } = item;
  const ground = chosen ? "bg-groove" : cited ? cites[cited] : changes[change];
  return (
    <Pressable
      accessibilityHint={hint}
      accessibilityState={{ selected: chosen }}
      disabled={!onPress}
      onPress={onPress}
      className={`h-[var(--line)] w-full flex-row items-center active:bg-groove ${ground}`}
    >
      <Text
        aria-hidden
        maxFontSizeMultiplier={largestScale}
        className={`w-11 pr-1 text-right font-mono text-[11px] ${chosen ? "font-semibold text-foreground" : "text-muted-foreground/80"}`}
      >
        {number}
      </Text>
      <Text
        aria-hidden
        maxFontSizeMultiplier={largestScale}
        className={`w-5 text-center font-mono text-[12.5px] ${signColors[change]}`}
      >
        {signs[change]}
      </Text>
      <Text
        numberOfLines={1}
        ellipsizeMode="clip"
        maxFontSizeMultiplier={largestScale}
        className="flex-1 font-mono text-[12.5px] text-foreground"
      >
        <Painted text={text} tokens={tokens} mark={mark} removed={change === "removed"} />
      </Text>
    </Pressable>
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

function Painted({
  text,
  tokens,
  mark,
  removed,
}: {
  text: string;
  tokens: readonly Token[] | undefined;
  mark: Span | undefined;
  removed: boolean;
}) {
  const parts = tokens ?? [{ text, kind: "plain" as const }];
  const end = Math.min(text.length, longestShown);
  if (!mark || mark.from >= mark.to) return cutTokens(parts, 0, end).map(paint);
  return (
    <>
      {cutTokens(parts, 0, mark.from).map(paint)}
      <Text className={removed ? "bg-removed-mark" : "bg-added-mark"}>
        {cutTokens(parts, mark.from, Math.min(mark.to, end)).map(paint)}
      </Text>
      {cutTokens(parts, mark.to, end).map(paint)}
    </>
  );
}

function paint({ text, kind }: Token, index: number) {
  const words = text.replaceAll("\t", "    ");
  return colors[kind] ? (
    <Text key={index} className={colors[kind]}>
      {words}
    </Text>
  ) : (
    words
  );
}
