export const accentedLetters = {
  a: "áàâã",
  c: "ç",
  e: "éê",
  i: "í",
  o: "óôõ",
  u: "úü",
} as const;

const plainLetters = new Map(
  Object.entries(accentedLetters).flatMap(([plain, accented]) =>
    Array.from(accented, (letter) => [letter, plain] as const),
  ),
);

export function searchText(text: string): string {
  return Array.from(text.toLowerCase(), (letter) => plainLetters.get(letter) ?? letter).join("");
}
