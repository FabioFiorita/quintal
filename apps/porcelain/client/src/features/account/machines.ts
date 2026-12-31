import { prefix, query } from "../../product.ts";
import { keys } from "../../keys.ts";

export const [, useMachine] = query(
  (computerId: string) => [prefix, "machine", computerId] as const,
  (client, _signal, computerId) => client.machine(computerId),
  { retry: false },
);

export const [, useProjects] = query(keys.projects, async (client) => {
  const { projects } = await client.projects();
  return projects;
});
