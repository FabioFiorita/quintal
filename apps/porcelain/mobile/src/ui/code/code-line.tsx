import { cutTokens, type Token, type TokenKind } from "@porcelain/contracts/rules";
import { Pressable, Text, View } from "react-native";
import type { CodeItem } from "./items.ts";
import type { Row } from "./rows.ts";

export const largestScale = 1.3;
export const longestShown = 1000;

const cites = { celadon: "bg-celadon-mark", amber: "bg-amber-mark" } as const;
const changes = { same: "", added: "bg-added-soft", removed: "bg-removed-soft" } as const;
const signs = { same: " ", added: "+", removed: "-" } as const;
const signColors = { same: "", added: "text-added", removed: "text-removed" } as const;

export function CodeLine({
  item,
  rows,
  chosen,
  hint,
  onPress,
}: {
  item: Extract<CodeItem, { kind: "line" }>;
  rows: readonly Row[];
  chosen: boolean;
  hint: string | undefined;
  onPress: (() => void) | undefined;
}) {
  const { number, change, cited, alerted } = item;
  const look = alerted ? cites.amber : cited ? "bg-pick" : changes[change];
  const ground = chosen ? "bg-groove" : look;
  return (
    <Pressable
      accessibilityHint={hint}
      accessibilityState={{ selected: chosen }}
      disabled={!onPress}
      onPress={onPress}
      className={`w-full flex-row active:bg-groove ${ground}`}
    >
      <Text
        aria-hidden
        maxFontSizeMultiplier={largestScale}
        className={`h-[var(--line)] w-11 pr-1 text-right font-mono text-[11px] leading-[21px] ${chosen ? "font-semibold text-foreground" : "text-muted-foreground"}`}
      >
        {number}
      </Text>
      <Text
        aria-hidden
        maxFontSizeMultiplier={largestScale}
        className={`h-[var(--line)] w-5 text-center font-mono text-[12.5px] leading-[21px] ${signColors[change]}`}
      >
        {signs[change]}
      </Text>
      <View className="flex-1">
        {rows.map((row) => (
          <Text
            key={row.from}
            numberOfLines={1}
            ellipsizeMode="clip"
            maxFontSizeMultiplier={largestScale}
            className="h-[var(--line)] font-mono text-[12.5px] leading-[21px] text-foreground"
          >
            {" ".repeat(row.indent)}
            <Painted row={row} item={item} />
          </Text>
        ))}
      </View>
    </Pressable>
  );
}

export function CodePeek({
  code,
  tokens,
  cited,
}: {
  code: string;
  tokens: readonly (readonly Token[])[] | null;
  cited?: "amber" | "celadon";
}) {
  return (
    <View aria-hidden className="overflow-hidden rounded-lg border border-border bg-background p-3">
      {code.split("\n").map((text, index) => (
        <Text
          key={index}
          numberOfLines={1}
          maxFontSizeMultiplier={largestScale}
          className={`-mx-3 px-3 font-mono text-[12.5px] leading-[20px] text-foreground ${cited ? cites[cited] : ""}`}
        >
          {(tokens?.[index] ?? [{ text, kind: "plain" as const }]).map(paint)}
        </Text>
      ))}
    </View>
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
  row: { from, to },
  item: { text, tokens, mark, change },
}: {
  row: Row;
  item: Extract<CodeItem, { kind: "line" }>;
}) {
  const parts = tokens ?? [{ text, kind: "plain" as const }];
  const starts = Math.max(from, mark?.from ?? to);
  const ends = Math.min(to, mark?.to ?? to);
  if (starts >= ends) return cutTokens(parts, from, to).map(paint);
  return (
    <>
      {cutTokens(parts, from, starts).map(paint)}
      <Text className={change === "removed" ? "bg-removed-mark" : "bg-added-mark"}>
        {cutTokens(parts, starts, ends).map(paint)}
      </Text>
      {cutTokens(parts, ends, to).map(paint)}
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
