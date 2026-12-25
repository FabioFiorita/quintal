import { cutBetweenCharacters } from "@quintal/api/contracts/rules";
import { limits, type CreateStarterList } from "@tastik/contracts";
import type { Translate } from "@tastik/i18n";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTastikClient } from "../../product.ts";
import { starterListWords } from "./copy.ts";
import { starterList, type TastikOnboardingAnswers } from "./flow.ts";
import {
  draftFromAnswers,
  draftFromSaved,
  draftToSave,
  fitsAnswers,
  isJustAdded,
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

const capped = (name: string) => cutBetweenCharacters(name, limits.nameLength);

export function useStarterListEditor(device: StarterListOnDevice, answers: Answers, t: Translate) {
  const client = useTastikClient();
  const words = starterListWords(t);
  const { icon, color, sharedWith } = starterList(answers);
  const start = useQuery(startingList(device, answers, words, () => client.newId())).data;
  const [edited, setEdited] = useState<StarterListDraft>();
  if (start === undefined) return undefined;
  const draft = edited?.id === start.id ? edited : draftFromSaved(start);

  function change(next: StarterListDraft) {
    setEdited(next);
    const kept = draftToSave(next);
    if (kept !== undefined) device.save(kept).catch(() => undefined);
  }

  return {
    icon,
    color,
    name: draft.name,
    rename: (name: string) => change(renamed(draft, capped(name))),
    items: draft.items.map((item, index) => {
      const { key, name } = item;
      const position = index + 1;
      return {
        key,
        name,
        label: t("onboarding.starterList.itemName", { position }),
        removeLabel:
          name.trim() === ""
            ? t("onboarding.starterList.removeEmpty", { position })
            : t("onboarding.starterList.remove", { name: name.trim() }),
        justAdded: isJustAdded(draft, item),
        rename: (next: string) => change(itemRenamed(draft, key, capped(next))),
        remove: () => change(itemRemoved(draft, key)),
      };
    }),
    addItem: () => change(itemAdded(draft)),
    sharing: words.sharing[sharedWith],
  };
}
