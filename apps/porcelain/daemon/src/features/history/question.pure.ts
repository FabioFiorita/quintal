const shortestWord = 4;

export function wordsToFind(question: string) {
  const words = question.match(/[\p{L}\p{N}_-]+/gu) ?? [];
  return [...new Set(words.filter(({ length }) => length >= shortestWord))];
}
