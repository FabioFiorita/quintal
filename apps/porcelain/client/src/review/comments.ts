import {
  type ChangedFile,
  type Claim,
  type Comment,
  type CommentTarget,
  type Delivery,
  type Evidence,
  type Explainer,
  isSettled,
  linesOf,
  type MediaSide,
  notReceived,
  type Topic,
} from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import type { Hunk } from "@porcelain/contracts/rules";
import type { Attached } from "./attach.ts";
import type { Patched } from "./diff.ts";
import { agentName, countWords } from "./words.ts";

export type LinesTarget = Extract<CommentTarget, { on: "lines" }>;

export interface SideLines {
  readonly side: MediaSide;
  readonly startLine: number;
  readonly endLine: number;
}

export interface PlacedComment extends SideLines {
  readonly comment: Comment;
  readonly target: LinesTarget;
  readonly changed: boolean;
}

const excerptLimit = 4000;

export const excerptOf = (text: string | null, { startLine, endLine }: SideLines) =>
  linesOf(text ?? "")
    .slice(startLine - 1, endLine)
    .join("\n")
    .slice(0, excerptLimit);

function nearest(numbers: readonly number[], to: number) {
  return numbers.reduce<number | undefined>(
    (best, number) =>
      best === undefined || Math.abs(number - to) < Math.abs(best - to) ? number : best,
    undefined,
  );
}

function linesNow({ startLine, endLine, excerpt }: LinesTarget, text: string) {
  const lines = linesOf(text);
  const quoted = linesOf(excerpt);
  if (excerpt.length === excerptLimit) quoted.pop();
  const saysSo = (first: number) =>
    quoted.every((line, index) => lines[first - 1 + index]?.trim() === line.trim());
  const starts = lines.map((_, index) => index + 1).filter(saysSo);
  const start = nearest(starts, startLine);
  if (start !== undefined) {
    const end = Math.min(start + endLine - startLine, lines.length);
    return { startLine: start, endLine: end, changed: false };
  }
  const end = Math.min(endLine, lines.length);
  return { startLine: Math.min(startLine, end), endLine: end, changed: true };
}

const removedLines = (hunks: readonly Hunk[]) =>
  hunks.flatMap(({ rows }) =>
    rows.flatMap(({ kind, before }) => (kind === "removed" && before !== null ? [before] : [])),
  );

export function placeComments(
  comments: readonly Comment[],
  { path, hunks, before, after }: Patched,
  oldPath: string | null,
): PlacedComment[] {
  const paths = { before: oldPath ?? path, after: path };
  const texts = { before, after };
  const removed = removedLines(hunks);
  return comments.flatMap((comment) => {
    const { target } = comment;
    if (target.on !== "lines" || target.path !== paths[target.side]) return [];
    const { side } = target;
    const now = linesNow(target, texts[side] ?? "");
    const endLine = side === "after" ? now.endLine : nearest(removed, now.endLine);
    if (!endLine) return [];
    const startLine = Math.min(now.startLine, endLine);
    const changed = now.changed || endLine !== now.endLine;
    return [{ comment, target, side, startLine, endLine, changed }];
  });
}

const samePlace = (target: CommentTarget, path: string) =>
  target.on === "lines" && target.path === path;

export function commentsIn(
  comments: readonly Comment[],
  files: readonly ChangedFile[],
  { claims, evidence }: Attached,
) {
  return comments.filter(({ target }) => {
    if (target.on === "claim") return claims.some(({ id }) => id === target.claimId);
    if (target.on === "evidence") return evidence.some(({ id }) => id === target.evidenceId);
    return files.some(
      ({ path, oldPath }) =>
        samePlace(target, path) || (oldPath !== null && samePlace(target, oldPath)),
    );
  });
}

export function commentsElsewhere(
  comments: readonly Comment[],
  files: readonly ChangedFile[],
  all: { readonly claims: readonly Claim[]; readonly evidence: readonly Evidence[] },
) {
  const placed = new Set(commentsIn(comments, files, all));
  return comments.filter((comment) => !placed.has(comment));
}

export const commentsOnBrief = (
  comments: readonly Comment[],
  kind: Explainer["kind"] | undefined,
) => comments.filter(({ target }) => target.on === "brief" && target.kind === kind);

const newsKinds = ["answered", "unsent", "open"] as const;

export interface CommentMark {
  readonly kind: (typeof newsKinds)[number];
  readonly words: string;
  readonly ids: readonly string[];
  readonly first: Comment;
}

function newsOf(
  { id, done, messages }: Comment,
  beingSent: ReadonlySet<string>,
): CommentMark["kind"] {
  const last = messages.at(-1);
  if (done || last?.by === "agent") return "answered";
  return last && notReceived(last) && !beingSent.has(id) ? "unsent" : "open";
}

export function commentMarks(
  language: Parameters<typeof countWords>[0],
  comments: readonly Comment[],
  beingSent: ReadonlySet<string>,
): CommentMark[] {
  const counts = countWords(language);
  const byNews = Map.groupBy(
    comments.filter((comment) => !isSettled(comment)),
    (comment) => newsOf(comment, beingSent),
  );
  return newsKinds.flatMap((kind) => {
    const some = byNews.get(kind) ?? [];
    const [first] = some;
    if (!first) return [];
    return [
      { kind, first, ids: some.map(({ id }) => id), words: counts.comments(kind, some.length) },
    ];
  });
}

export function commentDelivery(
  t: Translate,
  { agentTarget }: Topic,
  comment: Comment,
  deliveries: readonly Delivery[],
  isBeingSent: boolean,
) {
  const last = comment.messages.at(-1);
  if (!last || isSettled(comment)) return undefined;
  const agent = agentName(agentTarget) ?? t("send.agent");
  if (comment.done)
    return { state: "arrived", words: t("comment.doneByAgent", { agent }) } as const;
  if (last.by === "agent") return undefined;
  if (isBeingSent) return { state: "sending", words: t("comment.sending", { agent }) } as const;
  const delivery = deliveries.find(({ createdAt }) => createdAt === last.sentAt);
  if (!notReceived(last)) {
    const word = delivery?.status === "queued" ? "comment.queued" : "comment.arrived";
    return { state: "arrived", words: t(word, { agent }) } as const;
  }
  const { status, problem, copyText } = delivery ?? {};
  const words =
    status === "copy_only"
      ? t("comment.copyOnly")
      : t(problem === "needs_approval" ? "comment.needsApproval" : "comment.failed", { agent });
  return { state: "waiting", words, copyText, canSend: status !== "copy_only" } as const;
}

export const agentCalled = (t: Translate, { agentTarget }: Topic) =>
  agentName(agentTarget) ?? t("send.agent");
