import { type Comment, isUndecidedAlert, type Topic } from "@porcelain/contracts";
import type { DaemonContext } from "../context.ts";
import { sendToAgent } from "../features/agents/send.ts";
import { keepComment } from "../features/comments/comments.ts";
import { onlyOne } from "../features/repository/related.ts";
import type { Found } from "../features/repository/surprises.ts";

function link({ store }: DaemonContext, topicId: string, comments: ReadonlyMap<string, Comment>) {
  const made = store.madeGroups.find(topicId, onlyOne);
  if (!made?.surprises) return;
  const surprises = made.surprises.map(({ comment, ...surprise }) => {
    const id = comment ?? comments.get(surprise.text)?.id;
    return id && store.comments.find(topicId, id) ? { ...surprise, comment: id } : surprise;
  });
  store.madeGroups.save(topicId, onlyOne, 0, { ...made, surprises });
}

function forget({ store }: DaemonContext, topicId: string, comments: Iterable<Comment>) {
  for (const { id } of comments) store.comments.remove(topicId, id);
}

export async function askBuilder(context: DaemonContext, topic: Topic, found: readonly Found[]) {
  const { store } = context;
  const { id: topicId } = topic;
  const asked = new Map(
    found
      .filter(({ surprise }) => surprise.comment === undefined)
      .map(({ surprise: { text, why }, target }) => [
        text,
        keepComment(context, topic, { target, body: text, alert: { why } }),
      ]),
  );
  const askedIds = [...asked.values()].map(({ id }) => id);
  const standing = new Set([...askedIds, ...found.map(({ surprise }) => surprise.comment)]);
  store.changeTopic(topicId, ({ updatedAt }) => {
    const undecided = store.comments.list(topicId).filter(isUndecidedAlert);
    forget(
      context,
      topicId,
      undecided.filter(({ id }) => !standing.has(id)),
    );
    link(context, topicId, asked);
    return { updatedAt };
  });
  if (asked.size === 0) return;
  const { status } = await sendToAgent(context, topicId, { commentIds: askedIds });
  if (status === "delivered" || status === "queued") return;
  store.changeTopic(topicId, ({ updatedAt }) => {
    forget(context, topicId, asked.values());
    link(context, topicId, new Map());
    return { updatedAt };
  });
}
