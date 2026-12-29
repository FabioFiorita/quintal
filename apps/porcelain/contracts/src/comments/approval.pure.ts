import type { Comment } from "./schemas.ts";
import { notReceived } from "./turns.pure.ts";

export const isApproval = ({ approves }: Comment) => approves !== undefined;

export const hasArrived = ({ messages: [first] }: Comment) =>
  first !== undefined && !notReceived(first);

export const isApproved = (comments: readonly Comment[], headSha: string) =>
  comments.some((comment) => comment.approves === headSha && hasArrived(comment));
