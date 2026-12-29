import { useAt } from "@quintal/ui/hooks/use-render-again-at";
import { useState } from "react";

const undoFor = 8000;

export function useJustArchived() {
  const [last, setLast] = useState<{ topicId: string; until: number }>();
  useAt(last?.until ?? null, () => setLast(undefined));
  const archived = (topicId: string) => setLast({ topicId, until: Date.now() + undoFor });
  return [last?.topicId, archived] as const;
}
