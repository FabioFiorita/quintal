import type { Changes, TopicDetail } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import { inNoLine } from "@quintal/api/client";
import { keys } from "../../keys.ts";
import { change } from "../../product.ts";
import { refresh } from "../../refresh.ts";
import { silentWords } from "../../words.ts";

const useLookAgain = change((client, topicId: string) => ({
  ...inNoLine,
  mutationFn: () => client.lookAgain(topicId),
  onSettled: refresh([...keys.topic(topicId), "changes"]),
}));

function lookWords(
  t: Translate,
  { topic, merged, project }: TopicDetail,
  { related, headSha }: Changes,
) {
  if (!related || topic.draft || merged || !project.checker) return undefined;
  const { reading, surprises, surprisesAt, silentFolder } = related;
  if (reading) return { words: t("surprises.looking"), reading };
  const action = t(surprises ? "surprises.lookAgain" : "surprises.look");
  const silent = silentWords(t, silentFolder);
  if (silent) return { words: silent, reading, action };
  if (!surprises) return { words: t("surprises.unchecked"), reading, action };
  if (surprisesAt !== headSha) return { words: t("surprises.earlier"), reading, action };
  return surprises.length === 0 ? { words: t("surprises.none"), reading } : undefined;
}

export function useLooked(t: Translate, detail: TopicDetail, changes: Changes) {
  const { mutate, isPending, error } = useLookAgain(detail.topic.id);
  const looked = lookWords(t, detail, changes);
  return looked && { ...looked, look: () => mutate(), working: isPending, error };
}
