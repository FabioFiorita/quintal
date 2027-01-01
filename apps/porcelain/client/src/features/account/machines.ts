import { change, prefix, query } from "../../product.ts";
import { keys } from "../../keys.ts";
import { refresh } from "../../refresh.ts";

export const [, useMachine] = query(
  (computerId: string) => [prefix, "machine", computerId] as const,
  (client, _signal, computerId) => client.machine(computerId),
  { retry: false },
);

export const [, useProjects] = query(keys.projects, (client) => client.projects());

export const useRemoveProject = change((client, projectId: string) => ({
  scope: { id: [prefix, "project", projectId].join("-") },
  mutationFn: () => client.removeProject(projectId),
  onSettled: refresh(keys.projects, keys.topics),
}));
