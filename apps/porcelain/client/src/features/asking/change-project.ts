import type { ChangeProject } from "@porcelain/contracts";
import { keys } from "../../keys.ts";
import { change, prefix } from "../../product.ts";
import { refresh } from "../../refresh.ts";

export const useChangeProject = change((client, projectId: string) => ({
  scope: { id: [prefix, "project", projectId].join("-") },
  mutationFn: (changes: ChangeProject) => client.changeProject(projectId, changes),
  onSettled: refresh(keys.projects, keys.everyTopic),
}));
