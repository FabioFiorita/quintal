import { useAskedFiles, useAskFiles } from "../changes.ts";
import { makerNames } from "../review/related.ts";

const shortestQuestion = 2;

export function useAsker(topicId: string, search: string) {
  const question = search.trim();
  const { mutate } = useAskFiles(topicId);
  const asked = useAskedFiles(topicId);
  const latest = asked.findLast(({ variables }) => variables === question);
  const last = asked.findLast(({ data }) => data && !data.problem)?.data;
  const working = latest?.status === "pending";
  const found = latest?.data?.problem ? undefined : latest?.data;
  return {
    question,
    ask: () => {
      if (!working && question.length >= shortestQuestion) mutate(question);
    },
    canAsk: question.length >= shortestQuestion && !latest,
    working,
    found,
    finder: found?.answeredBy ? makerNames[found.answeredBy] : "",
    error: latest?.error ?? null,
    failed: Boolean(latest?.error ?? latest?.data?.problem),
    earlier: question === "" ? last : undefined,
  };
}

export type Asker = ReturnType<typeof useAsker>;

export function useFoundPlace(topicId: string, path: string | undefined, from: number | undefined) {
  const places = useAskedFiles(topicId).flatMap(({ data }) =>
    data ? data.matches.map((match) => ({ ...match, question: data.question })) : [],
  );
  return places.findLast((place) => place.path === path && place.startLine === from);
}
