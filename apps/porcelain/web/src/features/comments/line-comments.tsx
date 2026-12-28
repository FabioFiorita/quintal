import { excerptOf, type Patched, type PlacedComment, placeComments } from "@porcelain/client";
import type { ChangeScope } from "@porcelain/contracts";
import type { DiffRow } from "@porcelain/contracts/rules";
import { useMediaQuery } from "@quintal/ui/web";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { useChooseLines } from "@/ui/code/choose-lines.ts";
import type { LineNotes } from "@/ui/code/diff-view.tsx";
import { Composer } from "./composer.tsx";
import { QuotedLines, useLineWords } from "./quote.tsx";
import { CommentThread } from "./thread.tsx";
import { useComments } from "./use-comments.ts";

export function useLineComments(
  patched: Patched,
  oldPath: string | null,
  scope: ChangeScope,
): LineNotes {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const lineWords = useLineWords();
  const touch = useMediaQuery("(pointer: coarse)");
  const { choosing, clear } = useChooseLines();
  const { chosen, dragging } = choosing;
  const canChoose = ({ kind }: DiffRow) => scope === "topic" || kind !== "removed";
  const placed = placeComments(useComments(), patched, oldPath).filter(
    ({ side }) => scope === "topic" || side === "after",
  );
  const endsAt = ({ side, endLine }: Pick<PlacedComment, "side" | "endLine">, row: DiffRow) =>
    row[side] === endLine && (side === "after" || row.kind === "removed");

  const under = (row: DiffRow) => {
    const here = placed.filter((comment) => endsAt(comment, row));
    const lines = chosen && !dragging && row[chosen.side] === chosen.endLine ? chosen : undefined;
    if (here.length === 0 && !lines) return null;
    return (
      <div className="flex flex-col gap-5 border-y bg-sunk px-3 py-3 text-sm wide:pr-4 wide:pl-15">
        {here.map(({ comment, target, changed, ...place }) => (
          <CommentThread key={comment.id} comment={comment}>
            {changed ? (
              <QuotedLines target={target} title={t("comment.changed")} />
            ) : place.startLine === place.endLine ? null : (
              <p className="text-xs text-muted-foreground">{lineWords(place)}</p>
            )}
          </CommentThread>
        ))}
        {lines ? (
          <Composer
            about={{
              target: {
                on: "lines",
                path: lines.side === "before" ? (oldPath ?? patched.path) : patched.path,
                side: lines.side,
                startLine: lines.startLine,
                endLine: lines.endLine,
                excerpt: excerptOf(patched[lines.side], lines),
              },
            }}
            draft={`${topicId} ${patched.path}`}
            onClose={clear}
          >
            <span className="block font-medium text-foreground">{lineWords(lines)}</span>
            {t(touch ? "comment.moreLines.touch" : "comment.moreLines")}
          </Composer>
        ) : null}
      </div>
    );
  };

  return {
    choosing,
    canChoose,
    label: (line) => t("comment.line", { line: String(line) }),
    shown: placed
      .filter(({ side }) => side === "after")
      .map(({ startLine, endLine }) => ({ from: startLine, to: endLine })),
    under,
  };
}
