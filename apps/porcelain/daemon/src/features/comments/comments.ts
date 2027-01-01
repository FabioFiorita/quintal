import { randomUUID } from "node:crypto";
import {
  asksPerson,
  commentWaitsToBeSent,
  hasArrived,
  isApproval,
  linesOf,
  notReceived,
  type AddComment,
  type AskReviewer,
  type ChangeComment,
  type Comment,
  type CommentMessage,
  type CommentTarget,
  type ListedTopic,
  type ReplyToComment,
  type Topic,
  waitsForOpinion,
} from "@porcelain/contracts";
import { spaced } from "@quintal/api/contracts/rules";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { changedFiles } from "../../git/changes.ts";
import { keepTexts, readListed } from "../../git/files.ts";
import { commitNamed } from "../../git/log.ts";
import type { Workspace } from "../../git/workspace.ts";
import { mediaOf } from "../evidence/evidence.ts";
import { lastKnownHead, refreshHead } from "../heads/head.ts";
import { topicRange } from "../heads/range.ts";

type LinesTarget = Extract<CommentTarget, { on: "lines" }>;

const excerptLimit = 4000;

async function linesAsked(workspace: Workspace, { path, startLine, endLine }: LinesTarget) {
  const { content } = await readListed(workspace, path).catch((error: unknown) => {
    if (!(error instanceof DaemonError)) throw error;
    throw new DaemonError("file_changed", `${path} can't be read (${error.code}).`);
  });
  const lines = linesOf(content);
  if (endLine < startLine || endLine > lines.length) {
    const there = `${path} has ${lines.length} lines, so ${startLine}-${endLine} isn't there.`;
    throw new DaemonError("file_changed", there);
  }
  return lines.slice(startLine - 1, endLine).join("\n");
}

async function withExcerpt(context: DaemonContext, topic: Topic, target: LinesTarget) {
  const { workspace, baseSha } = await topicRange(context, topic);
  const read = target.side === "before" ? { ...workspace, commit: baseSha } : workspace;
  const said = await linesAsked(read, target);
  if (target.earlier) return target;
  const { path, startLine, endLine, excerpt } = target;
  if (!spaced(said).includes(spaced(excerpt))) {
    const lines = `${path}:${startLine}-${endLine}`;
    throw new DaemonError("file_changed", `${lines} no longer says what the comment quotes.`);
  }
  return { ...target, excerpt: excerpt || said.slice(0, excerptLimit) };
}

async function readNow(context: DaemonContext, topic: Topic, target: CommentTarget) {
  const path = "path" in target ? target.path : undefined;
  if (path === undefined) return {};
  const range = await topicRange(context, topic);
  const files = await changedFiles(range);
  const file = files.find((one) => one.path === path || one.oldPath === path);
  if (!file) return {};
  await keepTexts(range.workspace, [file]);
  return { fingerprint: file.fingerprint };
}

async function checkedTarget(context: DaemonContext, topic: Topic, target: CommentTarget) {
  const { store } = context;
  switch (target.on) {
    case "lines":
      return withExcerpt(context, topic, target);
    case "evidence":
      if (target.side) mediaOf(context, topic.id, target.evidenceId, target.side);
      else if (!store.evidence.find(topic.id, target.evidenceId))
        throw new DaemonError("not_found");
      return target;
    case "brief":
      if (!store.explainers.find(topic.id, target.kind)) throw new DaemonError("not_found");
      return target;
    case "topic":
      if (target.commit) await commitNamed(store.project(topic.projectId).repoPath, target.commit);
      return target;
  }
}

export function standingComments({ store }: Pick<DaemonContext, "store">, topicId: string) {
  const { headSha } = store.topic(topicId);
  return store.comments
    .list(topicId)
    .filter(
      (comment) => !isApproval(comment) || comment.approves === headSha || hasArrived(comment),
    );
}

export function keepComment(
  { store, now }: DaemonContext,
  { id: topicId, headSha }: Topic,
  {
    body,
    ...about
  }: AddComment & Pick<Comment, "alert" | "approves" | "fingerprint" | "choices" | "recommended">,
  by: CommentMessage["by"] = "person",
): Comment {
  const at = now();
  const comment: Comment = {
    ...about,
    id: randomUUID().slice(0, 8),
    topicId,
    headSha,
    messages: [{ by, body, writtenAt: at }],
    done: false,
    createdAt: at,
  };
  store.changeTopic(topicId, () =>
    store.comments.save(topicId, comment.id, Date.parse(at), comment),
  );
  return comment;
}

export async function askReviewer(
  context: DaemonContext,
  topicId: string,
  { question, choices, recommended, at }: AskReviewer,
) {
  const topic = await refreshHead(context, topicId);
  const target = await checkedTarget(
    context,
    topic,
    at ? { on: "lines", side: "after", excerpt: "", ...at } : { on: "topic" },
  );
  const asked = { target, body: question, choices, recommended };
  context.store.changeTopic(topicId, () => ({ archivedAt: null }));
  return keepComment(context, topic, asked, "agent");
}

export function withdrawQuestion({ store }: DaemonContext, topicId: string, commentId: string) {
  const comment = store.comments.find(topicId, commentId);
  if (!comment || !asksPerson(comment)) throw new DaemonError("not_found");
  store.changeTopic(topicId, () => void store.comments.remove(topicId, commentId));
}

export async function addComment(
  context: DaemonContext,
  topicId: string,
  { target, body }: AddComment,
): Promise<Comment> {
  const topic = await refreshHead(context, topicId);
  const checked = await checkedTarget(context, topic, target);
  const read = await readNow(context, topic, checked);
  return keepComment(context, topic, { target: checked, body, ...read });
}

function rewrite(
  { store }: DaemonContext,
  topicId: string,
  commentId: string,
  change: (comment: Comment) => Comment,
) {
  const comment = store.comments.find(topicId, commentId);
  if (!comment) throw new DaemonError("not_found");
  const changed = change(comment);
  store.comments.save(topicId, commentId, Date.parse(comment.createdAt), changed);
  return changed;
}

function changeOne(
  context: DaemonContext,
  topicId: string,
  commentId: string,
  change: (comment: Comment) => Comment,
  topicChange: Partial<Topic> = {},
) {
  let changed: Comment | undefined;
  context.store.changeTopic(topicId, () => {
    changed = rewrite(context, topicId, commentId, change);
    return topicChange;
  });
  if (!changed) throw new DaemonError("not_found");
  return changed;
}

const settled = (done: boolean, by: CommentMessage["by"]) => ({
  done,
  doneBy: done ? by : undefined,
});

export async function changeComment(
  context: DaemonContext,
  topicId: string,
  commentId: string,
  { body, done }: ChangeComment,
) {
  const known = context.store.comments.find(topicId, commentId);
  const read =
    known && body !== undefined
      ? await readNow(context, await lastKnownHead(context, topicId), known.target)
      : {};
  return changeOne(context, topicId, commentId, ({ unseen: _unseen, ...comment }) => {
    if (body === undefined)
      return done === undefined ? comment : { ...comment, ...settled(done, "person") };
    const last = comment.messages.at(-1);
    const kept = last && notReceived(last) ? comment.messages.slice(0, -1) : comment.messages;
    const written = { by: "person" as const, body, writtenAt: context.now() };
    const messages = [...kept, written];
    return { ...comment, ...read, ...settled(done ?? false, "person"), messages };
  });
}

export function replyToComment(
  context: DaemonContext,
  topicId: string,
  commentId: string,
  { body, done }: ReplyToComment,
) {
  const at = context.now();
  const known = context.store.comments.find(topicId, commentId);
  const isOpinion = known !== undefined && waitsForOpinion(known);
  const answered = (comment: Comment): Comment => {
    const { messages } = received(comment, at);
    const reply = { by: "agent" as const, body, writtenAt: at };
    return {
      ...comment,
      ...settled(done, "agent"),
      ...(isOpinion ? {} : { unseen: true }),
      messages: body === "" ? messages : [...messages, reply],
    };
  };
  return changeOne(context, topicId, commentId, answered, isOpinion ? {} : { archivedAt: null });
}

export function commentNews(
  { store }: Pick<DaemonContext, "store">,
  topicId: string,
  comments: readonly Comment[],
): ListedTopic["news"] {
  const waiting = comments.filter(commentWaitsToBeSent);
  const failures = new Set(
    (waiting.length > 0 ? store.deliveries.list(topicId) : [])
      .filter(({ status }) => status === "failed")
      .map(({ createdAt }) => createdAt),
  );
  return {
    asked: comments.filter(asksPerson).map(({ id }) => id),
    answered: comments
      .filter((comment) => comment.unseen && !asksPerson(comment))
      .map(({ id }) => id),
    failed: waiting
      .filter(({ messages }) => failures.has(messages.at(-1)?.sentAt ?? ""))
      .map(({ id }) => id),
  };
}

const sent = (comment: Comment, at: string): Comment => ({
  ...comment,
  messages: comment.messages.map((message) =>
    notReceived(message) ? { ...message, sentAt: at } : message,
  ),
});

const received = (comment: Comment, at: string): Comment => ({
  ...comment,
  messages: comment.messages.map((message) =>
    notReceived(message) && message.sentAt !== undefined ? { ...message, receivedAt: at } : message,
  ),
});

function markAll(mark: typeof sent) {
  return (context: DaemonContext, topicId: string, comments: readonly Comment[], at: string) => {
    for (const { id } of comments) {
      if (!context.store.comments.find(topicId, id)) continue;
      rewrite(context, topicId, id, (comment) => mark(comment, at));
    }
  };
}

export const markSent = markAll(sent);
export const markReceived = markAll(received);
