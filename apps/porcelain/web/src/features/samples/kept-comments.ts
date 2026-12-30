import { type SampleComment, sampleCommentSchema } from "@porcelain/contracts";
import { useSyncExternalStore } from "react";
import { z } from "zod";

const keptSchema = z.array(sampleCommentSchema).catch([]);

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const keyOf = (projectId: string) => `porcelain.samples.${projectId}`;

const read = (kept: string | null): readonly SampleComment[] =>
  kept === null ? [] : keptSchema.parse(JSON.parse(kept));

export function useSampleComments(projectId: string) {
  const key = keyOf(projectId);
  const comments = read(useSyncExternalStore(subscribe, () => window.localStorage.getItem(key)));
  const keep = (next: readonly SampleComment[]) => {
    window.localStorage.setItem(key, JSON.stringify(next));
    for (const listener of listeners) listener();
  };
  return {
    comments,
    add: (comment: Omit<SampleComment, "id">) =>
      keep([...comments, { ...comment, id: new Date().toISOString() }]),
    remove: (id: string) => keep(comments.filter((one) => one.id !== id)),
    clear: () => keep([]),
  };
}
