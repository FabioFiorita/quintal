import type { AskForReview, Builder, Unreviewed, UnreviewedChange } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import { changeCachedQuery, inNoLine } from "@quintal/api/client";
import { keys } from "../../keys.ts";
import { change, prefix, query } from "../../product.ts";
import { refresh, type Refreshing } from "../../refresh.ts";
import { agentName } from "../../words.ts";
import { useProjects } from "../account/machines.ts";
import { workKey } from "../work-done.ts";

const unreviewedKey = (projectId: string) => [prefix, "unreviewed", projectId] as const;

export const [, useUnreviewed] = query(
  unreviewedKey,
  (client, _signal, projectId) => client.unreviewed(projectId),
  { staleTime: 0 },
);

export const useAskForReview = change((client, projectId: string) => ({
  ...inNoLine,
  mutationKey: workKey("review_asked", projectId),
  mutationFn: (asked: AskForReview) => client.askForReview(projectId, asked),
  onSuccess: (_delivery: unknown, { branch }: AskForReview, _made: unknown, context: Refreshing) =>
    changeCachedQuery<Unreviewed>(context.client, unreviewedKey(projectId), (known) => ({
      ...known,
      changes: known.changes.filter((change) => change.branch !== branch),
    })),
  onSettled: refresh(keys.topics),
}));

const useSetAsks = change((client, projectId: string) => ({
  scope: { id: [prefix, "asks", projectId].join("-") },
  mutationFn: (asks: boolean) => client.setAsks(projectId, asks),
  onSettled: refresh(keys.projects),
}));

const moments = ["onlyMe", "byItself"] as const;

export function useWhenToAsk(t: Translate, projectId: string) {
  const { data: projects } = useProjects();
  const { mutate, isPending, variables, error } = useSetAsks(projectId);
  const project = projects?.find(({ id }) => id === projectId);
  if (!project) return undefined;
  const asks = isPending ? variables : project.asksSince !== null;
  const value: (typeof moments)[number] = asks ? "byItself" : "onlyMe";
  return {
    body: t(`ask.when.${value}.body`),
    error,
    choice: {
      label: t("ask.when"),
      value,
      onChange: (next: typeof value) => mutate(next === "byItself"),
      options: moments.map((moment) => ({ value: moment, label: t(`ask.when.${moment}`) })),
    },
  };
}

export function changeWords(
  t: Translate,
  { builders }: UnreviewedChange,
  threadId: string | undefined,
) {
  const nameOf = ({ agent, title }: Builder) => `${agentName(agent) ?? ""}: ${title}`;
  const builder = builders.find(({ agent }) => agent.threadId === threadId) ?? builders[0];
  const agent = builder && agentName(builder.agent);
  return {
    threadId: builder?.agent.threadId,
    builtBy: builder ? nameOf(builder) : t("ask.nobody"),
    choices: builders.flatMap((one) => {
      const { threadId: id } = one.agent;
      return id === undefined ? [] : [{ id, name: nameOf(one) }];
    }),
    action: agent ? t("ask.agent", { agent }) : t("ask.message"),
  };
}
