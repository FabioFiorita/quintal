import { useState } from "react";

const drafts = new Map<string, string>();

export const draftsOf = (topicId: string) =>
  [...drafts].flatMap(([key, text]) => {
    const words = key.startsWith(`${topicId} `) ? text.trim() : "";
    return words ? [words] : [];
  });

export function useDraft(key: string, start = "") {
  const [text, setText] = useState(() => drafts.get(key) ?? start);
  const write = (next: string) => {
    if (next === "") drafts.delete(key);
    else drafts.set(key, next);
    setText(next);
  };
  return [text, write] as const;
}
