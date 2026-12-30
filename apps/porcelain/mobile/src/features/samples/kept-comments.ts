import type { SampleComment } from "@porcelain/contracts";
import { type KeptSampleComment, sampleComments, useKeptSampleComments } from "../../kept.ts";

export function useSampleComments(projectId: string) {
  const comments = (useKeptSampleComments() ?? []).filter((one) => one.projectId === projectId);
  const keep = (change: (all: readonly KeptSampleComment[]) => readonly KeptSampleComment[]) =>
    void sampleComments.saved().then((all) => sampleComments.save(change(all)));
  return {
    comments,
    add: (comment: Omit<SampleComment, "id">) =>
      keep((all) => [...all, { ...comment, projectId, id: new Date().toISOString() }]),
    remove: (id: string) => keep((all) => all.filter((one) => one.id !== id)),
    clear: () => keep((all) => all.filter((one) => one.projectId !== projectId)),
  };
}
