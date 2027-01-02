import { keys } from "../../keys.ts";
import { query } from "../../product.ts";

const always = { staleTime: 0 } as const;

export const [, useProjectTree] = query(
  (projectId: string) => [...keys.code(projectId), "tree"] as const,
  (client, _signal, projectId) => client.projectTree(projectId),
  always,
);

export const [, useProjectFile] = query(
  (projectId: string, path: string) => [...keys.code(projectId), "file", path] as const,
  (client, _signal, projectId, path) => client.projectFile(projectId, path),
  always,
);
