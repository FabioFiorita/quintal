export function cutBetweenCharacters(text: string, length: number) {
  let kept = "";
  for (const character of text) {
    if (kept.length + character.length > length) break;
    kept += character;
  }
  return kept.replace(/‍+$/, "");
}
