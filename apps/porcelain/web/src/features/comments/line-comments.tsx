import {
  type Patched,
  type PlacedComment,
  placeAlerts,
  placeComments,
  targetOn,
  useAlerts,
  useComments,
  useFilesLike,
} from "@porcelain/client";
import type { ChangeScope } from "@porcelain/contracts";
import type { DiffRow } from "@porcelain/contracts/rules";
import { useMediaQuery } from "@quintal/ui/web";
import { Fragment, useState } from "react";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { useChooseLines } from "@/ui/code/choose-lines.ts";
import type { LineNotes } from "@/ui/code/diff-view.tsx";
import { AlertOnLine } from "./alert.tsx";
import { Composer } from "./composer.tsx";
import { Reach, type Reaches } from "@/features/samples/reach.tsx";
import { QuotedLines, useLineWords } from "./quote.tsx";
import { CommentThread } from "./thread.tsx";

const beside = "px-3 py-3 wide:pr-4 wide:pl-15";

export function useLineComments(
  patched: Patched,
  oldPath: string | null,
  scope: ChangeScope,
): LineNotes {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const lineWords = useLineWords();
  const { choosing, clear } = useChooseLines();
  const { chosen, dragging } = choosing;
  const canChoose = ({ kind }: DiffRow) => scope === "topic" || kind !== "removed";
  const placed = placeComments(useComments(topicId), patched, oldPath).filter(
    ({ side }) => scope === "topic" || side === "after",
  );
  const alerts = useAlerts(t, topicId);
  const raised = scope === "topic" ? placeAlerts(alerts, patched.path, placed) : [];
  const alertOf = (id: string) => raised.find(({ alert }) => alert.opinion?.id === id)?.alert;
  const endsAt = ({ side, endLine }: Pick<PlacedComment, "side" | "endLine">, row: DiffRow) =>
    row[side] === endLine && (side === "after" || row.kind === "removed");

  const under = (row: DiffRow) => {
    const here = placed.filter((comment) => endsAt(comment, row));
    const alone = raised.filter((place) => !place.alert.opinion && endsAt(place, row));
    const lines = chosen && !dragging && row[chosen.side] === chosen.endLine ? chosen : undefined;
    if (here.length + alone.length === 0 && !lines) return null;
    return (
      <div className="border-y bg-sunk text-sm">
        {alone.map(({ alert }) => (
          <AlertOnLine key={alert.text} alert={alert} />
        ))}
        {here.map(({ comment, target, changed, ...place }) => {
          const alert = alertOf(comment.id);
          return (
            <Fragment key={comment.id}>
              {alert ? <AlertOnLine alert={alert} /> : null}
              <div className={beside}>
                <CommentThread comment={comment} onlyAnswers={alert !== undefined}>
                  {changed ? (
                    <QuotedLines
                      target={target}
                      title={t(target.earlier ? "comment.removed" : "comment.changed")}
                    />
                  ) : place.startLine === place.endLine ? null : (
                    <p className="text-xs text-muted-foreground">{lineWords(place)}</p>
                  )}
                </CommentThread>
              </div>
            </Fragment>
          );
        })}
        {lines ? (
          <div className={beside}>
            <Writing
              topicId={topicId}
              path={patched.path}
              target={targetOn(patched, oldPath, lines)}
              lines={lineWords(lines)}
              onClose={clear}
            />
          </div>
        ) : null}
      </div>
    );
  };

  return {
    choosing,
    canChoose,
    label: (line) => t("comment.line", { line: String(line) }),
    shown: [...placed, ...raised]
      .filter(({ side }) => side === "after")
      .map(({ startLine, endLine }) => ({ from: startLine, to: endLine })),
    isFlagged: (side, line) =>
      raised.some((at) => at.side === side && line >= at.startLine && line <= at.endLine),
    under,
  };
}

function Writing({
  topicId,
  path,
  target,
  lines,
  onClose,
}: {
  topicId: string;
  path: string;
  target: ReturnType<typeof targetOn>;
  lines: string;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const touch = useMediaQuery("(pointer: coarse)");
  const alike = useFilesLike(topicId, path);
  const [reach, setReach] = useState<Reaches>("one");
  return (
    <Composer
      about={{ target }}
      also={reach === "all" ? alike : []}
      draft={`${topicId} ${path}`}
      onClose={onClose}
    >
      <p className="font-medium text-foreground">{lines}</p>
      <p>{t(touch ? "comment.moreLines.touch" : "comment.moreLines")}</p>
      <Reach alike={alike} value={reach} onChange={setReach} />
    </Composer>
  );
}
