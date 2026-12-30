import { failureWords, topicTitle, useRemoveReview } from "@porcelain/client";
import type { Topic } from "@porcelain/contracts";
import { useLanguage } from "../language.ts";
import { tellProblem, useAskFirst } from "../ui/index.ts";

export function useDeleting(topic: Topic) {
  const { t } = useLanguage();
  const ask = useAskFirst();
  const { mutate } = useRemoveReview(topic.id);
  return () =>
    ask(t("delete.title", { title: topicTitle(topic) }), t("delete.body"), {
      label: t("delete.confirm"),
      danger: true,
      onPress: () =>
        mutate(undefined, {
          onError: (error) => tellProblem(t, t(failureWords(error).word)),
        }),
    });
}
