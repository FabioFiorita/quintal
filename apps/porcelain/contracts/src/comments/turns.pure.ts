import type { Comment, CommentMessage } from "./schemas.ts";

export const notReceived = ({ by, receivedAt }: CommentMessage) =>
  by === "person" && receivedAt === undefined;

export const isSettled = ({ done, doneBy }: Comment) => done && doneBy !== "agent";

export const isUndecidedAlert = (comment: Comment) =>
  comment.alert !== undefined &&
  !isSettled(comment) &&
  comment.messages.slice(1).every(({ by }) => by === "agent");

export const waitsForOpinion = (comment: Comment) =>
  isUndecidedAlert(comment) && comment.messages.length === 1;

export const asksPerson = ({ choices, done, messages }: Comment) =>
  choices !== undefined && !done && messages.every(({ by }) => by === "agent");

export const commentWaitsToBeSent = ({ done, messages }: Comment) =>
  !done && messages.some(notReceived);

export function commentWaitsForAgent({ done, messages }: Comment) {
  const last = messages.findLast(({ by, sentAt }) => by === "agent" || sentAt !== undefined);
  return !done && last?.by === "person";
}
