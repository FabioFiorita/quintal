import type {
  AskForReview,
  Builder,
  Project,
  Unreviewed,
  UnreviewedChange,
} from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import { changeCachedQuery, inNoLine } from "@quintal/api/client";
import { useQueries } from "@tanstack/react-query";
import { keys } from "../../keys.ts";
import { change, query, usePorcelainClient } from "../../product.ts";
import { refresh, type Refreshing } from "../../refresh.ts";
import { agentName } from "../../words.ts";
import { useProjects } from "../account/machines.ts";
import { workKey } from "../work-done.ts";

const [unreviewedQuery] = query(
  keys.unreviewed,
  (client, _signal, projectId) => client.unreviewed(projectId),
  { staleTime: 60_000 },
);

export interface WithoutReview {
  readonly project: Project;
  readonly change: UnreviewedChange;
}

export function useWithoutReview(onlyIn?: string) {
  const client = usePorcelainClient();
  const projects = (useProjects().data ?? []).filter(({ id }) => !onlyIn || id === onlyIn);
  const reads = useQueries({
    queries: projects.map(({ id }) => ({
      ...unreviewedQuery(client, id),
      refetchOnWindowFocus: true,
    })),
  });
  const waiting = projects
    .flatMap<WithoutReview>((project, index) =>
      (reads[index]?.data?.changes ?? []).map((change) => ({ project, change })),
    )
    .sort((one, other) => other.change.createdAt.localeCompare(one.change.createdAt));
  return {
    waiting,
    missesGitHub: reads.some(({ data }) => data?.askedGitHub === false),
    refetch: () => Promise.all(reads.map(({ refetch }) => refetch())),
  };
}

export const useAskForReview = change((client, projectId: string) => ({
  ...inNoLine,
  mutationKey: workKey("review_asked", projectId),
  mutationFn: (asked: AskForReview) => client.askForReview(projectId, asked),
  onSuccess: (_delivery: unknown, { branch }: AskForReview, _made: unknown, context: Refreshing) =>
    changeCachedQuery<Unreviewed>(context.client, keys.unreviewed(projectId), (known) => ({
      ...known,
      changes: known.changes.filter((change) => change.branch !== branch),
    })),
  onSettled: refresh(keys.topics),
}));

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
    builtBy: builder && nameOf(builder),
    choices: builders.flatMap((one) => {
      const { threadId: id } = one.agent;
      return id === undefined ? [] : [{ id, name: nameOf(one) }];
    }),
    action: agent ? t("ask.agent", { agent }) : t("ask.message"),
  };
}
