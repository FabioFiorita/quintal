import { layoutOf, type FileChoice, type Topic } from "@porcelain/contracts";
import { useChooseFile } from "../changes.ts";
import { useChanges, useFileLayout, useTree } from "../queries.ts";
import { arrangeFiles } from "./arrange.ts";

const noChoices: readonly FileChoice[] = [];

export function useFiles({ id, projectId }: Pick<Topic, "id" | "projectId">) {
  const tree = useTree(id);
  const changes = useChanges(id, "topic");
  const layout = useFileLayout(projectId);
  const { mutate, error } = useChooseFile(projectId);
  const choices = layout.data?.choices ?? noChoices;
  const changed = new Map(changes.data?.files.map((file) => [file.path, file]));
  return {
    tree,
    changed,
    shown:
      tree.data && !changes.isPending && !layout.isPending
        ? arrangeFiles(tree.data, changed.keys(), choices)
        : undefined,
    choiceFor: layoutOf(choices).choiceFor,
    place: (path: string, place: FileChoice["place"]) => mutate({ path, place }),
    problem: error,
  };
}

export type Files = ReturnType<typeof useFiles>;
