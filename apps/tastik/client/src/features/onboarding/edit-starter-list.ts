import { cutBetweenCharacters } from "@quintal/api/contracts/rules";
import { limits, type CreateStarterList } from "@tastik/contracts";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { starterListWords } from "./copy.ts";
import { starterList, type TastikOnboardingAnswers } from "./flow.ts";
import {
  draftFromAnswers,
  draftFromSaved,
  draftToSave,
  fitsAnswers,
  itemAdded,
  itemRemoved,
  itemRenamed,
  renamed,
  type StarterListDraft,
} from "./starter-list-draft.ts";
import type { StarterListOnDevice } from "./starter-list.ts";

type Answers = Pick<TastikOnboardingAnswers, "lists_most" | "shares_with">;

function startingList(
  device: StarterListOnDevice,
  answers: Answers,
  words: ReturnType<typeof starterListWords>,
  newId: () => string,
) {
  const list = starterList(answers);
  return queryOptions({
    queryKey: ["tastik", "starter-list-draft", list.name],
    queryFn: async (): Promise<CreateStarterList> => {
      const saved = await device.saved();
      if (saved !== null && fitsAnswers(saved, list)) return saved;
      const fresh = draftToSave(draftFromAnswers(list, words, newId()));
      if (fresh === undefined)
        throw new Error("The first run's starter list doesn't fit its kind.");
      await device.save(fresh);
      return fresh;
    },
    gcTime: 0,
  });
}

export function useStartingStarterList(
  device: StarterListOnDevice,
  answers: Answers,
  words: ReturnType<typeof starterListWords>,
  newId: () => string,
) {
  return useQuery(startingList(device, answers, words, newId));
}

const capped = (name: string) => cutBetweenCharacters(name, limits.nameLength);

export function useStarterListEditing(start: CreateStarterList, device: StarterListOnDevice) {
  const [draft, setDraft] = useState(() => draftFromSaved(start));
  function change(next: StarterListDraft) {
    setDraft(next);
    const kept = draftToSave(next);
    if (kept !== undefined) device.save(kept).catch(() => undefined);
  }
  return {
    draft,
    rename: (name: string) => change(renamed(draft, capped(name))),
    renameItem: (key: string, name: string) => change(itemRenamed(draft, key, capped(name))),
    removeItem: (key: string) => change(itemRemoved(draft, key)),
    addItem: () => change(itemAdded(draft)),
  };
}
