import {
  type ChangedFile,
  type Claim,
  type Comment,
  type CommentTarget,
  type Delivery,
  type Evidence,
  type Explainer,
  isSettled,
  isUndecidedAlert,
  lineRange,
  linesOf,
  type ChangeSide,
  notReceived,
  type Topic,
  waitsForOpinion,
  waitsForPermission,
} from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import type { Hunk } from "@porcelain/contracts/rules";
import type { FileGroup } from "../changes/arrange.ts";
import type { Attached } from "../changes/attach.ts";
import type { Patched } from "../changes/diff.ts";
import { agentCalled, agentName, countWords } from "../../words.ts";

export type LinesTarget = Extract<CommentTarget, { on: "lines" }>;

export interface SideLines {
  readonly side: ChangeSide;
  readonly startLine: number;
  readonly endLine: number;
}

export interface PlacedComment extends SideLines {
  readonly comment: Comment;
  readonly target: LinesTarget;
  readonly changed: boolean;
}

const excerptLimit = 4000;

const excerptOf = (text: string | null, { startLine, endLine }: SideLines) =>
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

function standsNow(hunks: readonly Hunk[], beforeLine: number) {
  const rows = hunks.flatMap((hunk) => hunk.rows);
  const at = rows.findIndex(({ before }) => before === beforeLine);
  const [above, below] = [rows.slice(0, at + 1).reverse(), rows.slice(at + 1)];
  return [...below, ...above].find(({ after }) => after !== null)?.after ?? 1;
}

export function targetOn(patched: Patched, oldPath: string | null, lines: SideLines): LinesTarget {
  const { path, hunks, whole } = patched;
  const { side } = lines;
  const target = { on: "lines", excerpt: excerptOf(patched[side], lines) } as const;
  if (side === "after") return { ...target, ...lines, path };
  if (!whole) return { ...target, ...lines, path: oldPath ?? path };
  const line = standsNow(hunks, lines.endLine);
  return { ...target, path, side: "after", startLine: line, endLine: line, earlier: true };
}

const removedLines = (hunks: readonly Hunk[]) =>
  hunks.flatMap(({ rows }) =>
    rows.flatMap(({ kind, before }) => (kind === "removed" && before !== null ? [before] : [])),
  );

export function placeComments(
  comments: readonly Comment[],
  patched: Patched,
  oldPath: string | null,
): PlacedComment[] {
  const { path, hunks, before, after, whole } = patched;
  if (whole) return placeSince(comments, patched, whole, oldPath);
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

function placeSince(
  comments: readonly Comment[],
  { hunks, before }: Patched,
  whole: Patched,
  oldPath: string | null,
): PlacedComment[] {
  const removed = new Set(removedLines(hunks));
  return placeComments(comments, whole, oldPath).map((placed) => {
    const { target, side, endLine, changed } = placed;
    if (side === "after" && !changed) return placed;
    const read = linesNow(target, before ?? "");
    if (!read.changed && removed.has(read.endLine)) return { ...placed, ...read, side: "before" };
    if (side === "after") return placed;
    const line = standsNow(whole.hunks, endLine);
    return { ...placed, side: "after", startLine: line, endLine: line, changed: true };
  });
}

const isAbout = (target: CommentTarget, { path, oldPath }: ChangedFile) =>
  (target.on === "lines" || target.on === "topic") &&
  target.path !== undefined &&
  (target.path === path || target.path === oldPath);

export const commentsOnFile = (comments: readonly Comment[], path: string) =>
  comments.filter(({ target }) => target.on === "topic" && target.path === path);

export const targetOnGroup = ({ title, summary, every }: FileGroup): CommentTarget => ({
  on: "topic",
  group: { title, summary, files: every.map(({ path }) => path) },
});

export const commentsOnGroup = (
  comments: readonly Comment[],
  { title }: Pick<FileGroup, "title">,
) => comments.filter(({ target }) => target.on === "topic" && target.group?.title === title);

export function placeOfComment({ target }: Pick<Comment, "target">, files: readonly ChangedFile[]) {
  switch (target.on) {
    case "lines":
    case "topic": {
      const file = files.find((one) => isAbout(target, one));
      return file && { path: file.path };
    }
    case "claim":
      return { claim: target.claimId };
    case "evidence":
      return { evidence: target.evidenceId };
    case "brief":
      return { briefing: "open" } as const;
  }
}

export function lineWords(
  t: Translate,
  { side, ...range }: Pick<LinesTarget, "side" | "startLine" | "endLine">,
) {
  const many = range.startLine === range.endLine ? "" : "s";
  return t(side === "before" ? `comment.about.oldLine${many}` : `comment.about.line${many}`, {
    lines: lineRange(range),
  });
}

export const groupWords = (t: Translate, target: CommentTarget) =>
  target.on === "topic" && target.group
    ? t("comment.about.group", { title: target.group.title || t("changes.group.other") })
    : undefined;

export function commentsIn(
  comments: readonly Comment[],
  files: readonly ChangedFile[],
  { claims, evidence }: Attached,
) {
  return comments.filter(({ target }) => {
    if (target.on === "claim") return claims.some(({ id }) => id === target.claimId);
    if (target.on === "evidence") return evidence.some(({ id }) => id === target.evidenceId);
    return files.some((file) => isAbout(target, file));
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

export function newsOf(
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
    comments.filter((comment) => !isSettled(comment) && !isUndecidedAlert(comment)),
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
  topic: Topic,
  comment: Comment,
  deliveries: readonly Delivery[],
  isBeingSent: boolean,
) {
  const last = comment.messages.at(-1);
  if (!last || isSettled(comment)) return undefined;
  const agent = agentCalled(t, topic);
  if (comment.done)
    return { state: "arrived", words: t("comment.doneByAgent", { agent }) } as const;
  if (last.by === "agent") return undefined;
  if (isBeingSent) return { state: "sending", words: t("comment.sending", { agent }) } as const;
  const delivery = deliveries.find(({ createdAt }) => createdAt === last.sentAt);
  if (!notReceived(last)) {
    if (waitsForOpinion(comment))
      return { state: "arrived", words: t("alert.asked", { agent }) } as const;
    const word = delivery?.status === "queued" ? "comment.queued" : "comment.arrived";
    return { state: "arrived", words: t(word, { agent }) } as const;
  }
  const { status, problem, copyText } = delivery ?? {};
  const words =
    status === "copy_only"
      ? t("comment.copyOnly")
      : t(problem === "needs_approval" ? "comment.needsApproval" : "comment.failed", { agent });
  const canSend = status !== "copy_only" && !waitsForPermission(comment, deliveries);
  return { state: "waiting", words, copyText, canSend } as const;
}

export function writerOf(t: Translate, topic: Topic | undefined, comment: Comment, index: number) {
  if (comment.messages[index]?.by === "agent") return topic ? agentCalled(t, topic) : "";
  return t(comment.alert && index === 0 ? "alert.writer" : "comment.you");
}

export const writeToWords = (t: Translate, topic: Topic | undefined) => {
  const agent = topic && agentName(topic.agentTarget);
  return agent ? t("comment.write.to", { agent }) : t("comment.write");
};
