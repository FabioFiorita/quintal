import { linesAt, requestFor, useProjects } from "@porcelain/client";
import { nameOf, type SampleComment } from "@porcelain/contracts";
import { useCounts } from "@/features/counts.ts";
import { useLanguage } from "@/language.tsx";
import { Button, IconButton } from "@/ui/button.tsx";
import { CopyButton } from "@/ui/copy-button.tsx";
import { TrashIcon } from "@/ui/icons.ts";
import { useSampleComments } from "./kept-comments.ts";
import { useSamplesPlace } from "./place.ts";

export function YourComments() {
  const { t } = useLanguage();
  const counts = useCounts();
  const { projectId, openFile } = useSamplesPlace();
  const { comments, clear } = useSampleComments(projectId);
  const project = useProjects().data?.find(({ id }) => id === projectId)?.name ?? "";
  if (comments.length === 0) return null;
  return (
    <section
      aria-label={t("samples.comments.title")}
      className="flex shrink-0 flex-col gap-2 border-t bg-raised px-4 py-3"
    >
      <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto overscroll-contain">
        {comments.map((comment) => (
          <li key={comment.id}>
            <CommentLine
              comment={comment}
              onOpen={() => {
                const { area, part, path } = comment;
                openFile({ area, part, path });
              }}
            />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-40 flex-1 text-xs text-pretty text-muted-foreground">
          <span className="font-medium text-foreground">
            {counts.sampleComments(comments.length)}
          </span>{" "}
          {t("samples.comments.how")}
        </p>
        <span className="ml-auto flex gap-2">
          <Button compact variant="ghost" onClick={clear}>
            {t("samples.comments.clear")}
          </Button>
          <CopyButton
            text={requestFor(t, project, comments)}
            copy={t("samples.comments.copy")}
            copied={t("send.copied")}
          />
        </span>
      </div>
    </section>
  );
}

export function CommentLine({ comment, onOpen }: { comment: SampleComment; onOpen?: () => void }) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { projectId } = useSamplesPlace();
  const { remove } = useSampleComments(projectId);
  const { id, body, path, alike } = comment;
  const lines = nameOf(linesAt(comment));
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere whitespace-pre-wrap">{body}</p>
        <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
          {onOpen ? (
            <button
              type="button"
              title={path}
              onClick={onOpen}
              className="font-mono underline-offset-2 hover:text-foreground hover:underline"
            >
              {lines}
            </button>
          ) : null}
          <span>
            {alike.length > 0
              ? t("samples.for.all", { number: format(alike.length + 1) })
              : t("samples.for.one")}
          </span>
        </p>
      </div>
      <IconButton label={t("samples.comments.remove")} onClick={() => remove(id)}>
        <TrashIcon />
      </IconButton>
    </div>
  );
}
