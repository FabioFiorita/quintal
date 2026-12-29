import { useSyncExternalStore } from "react";
import { z } from "zod";
import { sampleTopicId } from "@/features/sample/sample-client.ts";
import { type Place, placeSchema } from "./place.ts";

const keptSchema = z.object({
  search: placeSchema.default({}),
  list: z.number().optional(),
  file: z.object({ path: z.string(), top: z.number() }).optional(),
  unfolded: z.array(z.string()).default([]),
});

type KeptPlace = z.infer<typeof keptSchema>;

const keyOf = (topicId: string) => `porcelain.place.${topicId}`;

export const keptPlace = (topicId: string) =>
  keptSchema.parse(JSON.parse(window.sessionStorage.getItem(keyOf(topicId)) ?? "{}"));

const keep = (topicId: string, change: Partial<KeptPlace>) =>
  window.sessionStorage.setItem(
    keyOf(topicId),
    JSON.stringify({ ...keptPlace(topicId), ...change }),
  );

const written = (place: Place) => JSON.stringify(placeSchema.parse(place));
const nowhere = written({});

let here: string | undefined;

export const leaveReview = () => {
  here = undefined;
};

export function placeToReturnTo(topicId: string, search: Place) {
  const isArriving = here !== topicId;
  here = topicId;
  const kept = keptPlace(topicId);
  if (written(search) === written(kept.search)) return undefined;
  if (isArriving && written(search) === nowhere) return kept.search;
  keep(topicId, { search, file: undefined, ...(isArriving ? { list: undefined } : {}) });
  return undefined;
}

export const keepListTop = (topicId: string, list: number) => {
  if (topicId !== sampleTopicId) keep(topicId, { list });
};

export const keepFileTop = (topicId: string, path: string, top: number) => {
  if (topicId !== sampleTopicId) keep(topicId, { file: { path, top } });
};

export const wasInChange = (topicId: string, path: string) =>
  keptPlace(topicId).file?.path === path;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useUnfolded(topicId: string) {
  const kept = useSyncExternalStore(subscribe, () => JSON.stringify(keptPlace(topicId).unfolded));
  const unfolded: ReadonlySet<string> = new Set(z.array(z.string()).parse(JSON.parse(kept)));
  return {
    unfolded,
    fold: (key: string) => {
      const next = new Set(unfolded);
      if (!next.delete(key)) next.add(key);
      keep(topicId, { unfolded: [...next] });
      for (const listener of listeners) listener();
    },
  };
}
