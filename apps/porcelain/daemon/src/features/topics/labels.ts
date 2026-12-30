import type { Topic } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";

const folded = (label: string) => label.toLocaleLowerCase();

export function setLabels({ store }: DaemonContext, topicId: string, labels: readonly string[]) {
  const known = store.topics().flatMap((topic) => topic.labels);
  const spelled = labels.map(
    (label) => known.find((one) => folded(one) === folded(label)) ?? label,
  );
  return store.changeTopic(topicId, ({ updatedAt }): Partial<Topic> => ({
    labels: [...new Map(spelled.map((label) => [folded(label), label])).values()].sort((a, b) =>
      a.localeCompare(b),
    ),
    updatedAt,
  }));
}
