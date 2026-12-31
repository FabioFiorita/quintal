import { prefix, query } from "../../product.ts";
import { keys } from "../../keys.ts";

export const [machineQuery, useMachine] = query(
  (computerId: string) => [prefix, "machine", computerId] as const,
  (client, _signal, computerId) => client.machine(computerId),
  { retry: false },
);

export const [, useProjects] = query(keys.projects, (client) => client.projects());
