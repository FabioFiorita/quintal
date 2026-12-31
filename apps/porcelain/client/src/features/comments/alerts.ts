import {
  asksPerson,
  type ChangedFile,
  type Changes,
  type Comment,
  isSettled,
  isUndecidedAlert,
  type Surprise,
  surpriseKinds,
} from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import { countWords } from "../../words.ts";
import { useChanges } from "../changes/files.ts";
import { isAbout, type PlacedComment, type SideLines } from "./comments.ts";
import { useComments } from "./write-comments.ts";

export interface Alert extends Surprise {
  readonly title: string;
  readonly opinion: Comment | undefined;
}

interface PlacedAlert extends SideLines {
  readonly alert: Alert;
}

const order: readonly Surprise["kind"][] = [...surpriseKinds, "other"];

const standingAlerts = (
  t: Translate,
  surprises: readonly Surprise[],
  comments: readonly Comment[],
): Alert[] =>
  order.flatMap((kind) =>
    surprises
      .filter((surprise) => surprise.kind === kind)
      .map((surprise) => ({
        ...surprise,
        title: t(`surprises.${kind}`),
        opinion: comments.find(({ id }) => id === surprise.comment),
      }))
      .filter(({ opinion }) => !opinion || !isSettled(opinion)),
  );

export function useAlerts(t: Translate, topicId: string) {
  const comments = useComments(topicId);
  const related = useChanges(topicId, "topic").data?.related;
  return standingAlerts(t, related?.surprises ?? [], comments);
}

export const placeAlerts = (
  alerts: readonly Alert[],
  path: string,
  comments: readonly PlacedComment[],
): PlacedAlert[] =>
  alerts.flatMap((alert) => {
    const { side, line, opinion } = alert;
    if (alert.path !== path) return [];
    if (!opinion) return [{ alert, side, startLine: line, endLine: line }];
    const placed = comments.find(({ comment }) => comment.id === opinion.id);
    return placed ? [{ ...placed, alert }] : [];
  });

export function waitingInFiles(
  language: Parameters<typeof countWords>[0],
  changes: Changes | undefined,
  comments: readonly Comment[],
) {
  const counts = countWords(language);
  const alerts = standingAlerts(language.t, changes?.related?.surprises ?? [], comments);
  const undecided = alerts.filter(({ opinion }) => !opinion || isUndecidedAlert(opinion));
  const questions = comments.filter(asksPerson);
  return {
    alerts,
    waitingOn: (files: readonly ChangedFile[]) => {
      const raised = undecided.filter(({ path }) => files.some((file) => file.path === path));
      const asked = questions.filter(({ target }) => files.some((file) => isAbout(target, file)));
      return [
        ...(raised.length > 0 ? [counts.alerts(raised.length)] : []),
        ...(asked.length > 0 ? [counts.comments("asked", asked.length)] : []),
      ].join(" · ");
    },
  };
}
