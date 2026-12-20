export function around(text: string, piece: string): readonly [string, string] | undefined {
  const at = text.indexOf(piece);
  return at === -1 ? undefined : [text.slice(0, at), text.slice(at + piece.length)];
}
