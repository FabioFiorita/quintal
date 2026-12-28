export type TokenKind = "plain" | "keyword" | "string" | "function" | "constant" | "comment";

export interface Token {
  readonly text: string;
  readonly kind: TokenKind;
}

export function cutTokens(tokens: readonly Token[], from: number, to: number): Token[] {
  const cut: Token[] = [];
  let at = 0;
  for (const { text, kind } of tokens) {
    const part = text.slice(Math.max(0, from - at), Math.max(0, to - at));
    if (part) cut.push({ text: part, kind });
    at += text.length;
  }
  return cut;
}
