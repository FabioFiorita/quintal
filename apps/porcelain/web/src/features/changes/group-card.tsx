import { type Attached, describeGroup, type FileGroup } from "@porcelain/client";
import { type ChangedFile, folderOf } from "@porcelain/contracts";
import { ClaimList } from "@/features/claims/claim-list.tsx";
import type { Claims } from "@/features/claims/use-claims.ts";
import { EvidenceTiles } from "@/features/evidence/evidence-tiles.tsx";
import { LineCounts } from "@/features/proof/banner.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CheckIcon, ChevronRightIcon } from "@/ui/icons.ts";
import { reveal } from "@/ui/reveal.ts";
import { Row } from "@/ui/row.tsx";
import { FileLine } from "./file-line.tsx";
import type { Review } from "./use-review.ts";

export function GroupCard({
  group,
  attached: { claims, evidence },
  leads,
  review,
  desk,
}: {
  group: FileGroup;
  attached: Attached;
  leads: boolean;
  review: Review;
  desk: Claims;
}) {
  const language = useLanguage();
  const { t } = language;
  const { title, summary, state, hidden, parts, done } = describeGroup(language, group);
  return (
    <section
      aria-label={title}
      className={
        done
          ? "rounded-xl border border-transparent bg-sunk p-1.5"
          : "rounded-xl border bg-raised p-1.5 shadow-key"
      }
    >
      <div className={`flex items-start gap-2.5 pr-2 pl-3 ${done ? "py-1" : "pt-2 pb-2"}`}>
        {done ? (
          <CheckIcon aria-hidden="true" className="mt-1.5 size-4 shrink-0 text-celadon-ink" />
        ) : null}
        <div className="flex-1">
          <h2
            className={`text-pretty wrap-anywhere ${review.byChange ? "text-base/6 font-semibold" : "font-mono text-xs/6 font-medium"} ${done ? "pt-0.5 text-muted-foreground" : ""}`}
          >
            {title}
          </h2>
          {summary ? <p className="mt-0.5 text-pretty text-muted-foreground">{summary}</p> : null}
        </div>
        {done ? (
          <Button
            compact
            variant="ghost"
            onClick={() => review.mark(group.inReview, false)}
            className="text-muted-foreground"
          >
            {t("changes.unmark")}
          </Button>
        ) : null}
      </div>
      {claims.length + evidence.length > 0 ? (
        <div className="mb-1.5 flex flex-col gap-1.5">
          <ClaimList claims={claims} desk={desk} />
          <EvidenceTiles evidence={evidence} />
        </div>
      ) : null}
      {parts.map((part) => (
        <div key={part.key}>
          {part.heading ? (
            <h3
              className={`pt-1.5 pb-1 pl-3 font-sans text-xs font-medium ${part.kind === "first" ? "text-celadon-ink" : part.kind === "tests" ? "text-amber-ink" : "text-muted-foreground"}`}
            >
              {part.heading}
            </h3>
          ) : null}
          {part.folds ? (
            <Row
              selected={false}
              aria-expanded={part.open}
              onClick={() => review.fold(part.key)}
              className="group h-9 items-center gap-2.5 py-0"
            >
              <span className="grid size-5 shrink-0 place-items-center text-muted-foreground">
                <ChevronRightIcon
                  aria-hidden="true"
                  className="size-4 transition-transform group-aria-expanded:rotate-90"
                />
              </span>
              <span
                className={`flex-1 truncate ${part.kind === "tests" ? "text-amber-ink" : "text-muted-foreground"}`}
              >
                {part.words}
              </span>
              <LineCounts additions={part.additions} deletions={part.deletions} />
            </Row>
          ) : null}
          <FileLines files={part.drawn} review={review} />
        </div>
      ))}
      {done ? null : (
        <div className="mt-1 flex items-center justify-between gap-3 border-t border-border/60 pt-1.5 pr-1 pl-3">
          <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground tabular-nums">
            <span>{state}</span>
            {hidden ? <span>{hidden}</span> : null}
          </p>
          <Button
            compact
            variant={leads ? "default" : "outline"}
            onClick={() => review.finish(group)}
          >
            <CheckIcon aria-hidden="true" />
            {t("changes.group.mark")}
          </Button>
        </div>
      )}
    </section>
  );
}

function FileLines({ files, review }: { files: readonly ChangedFile[]; review: Review }) {
  if (files.length === 0) return null;
  return (
    <ul>
      {files.map((file) => {
        const selected = file.path === review.open?.path;
        return (
          <li
            key={file.path}
            ref={selected ? reveal : undefined}
            className="h-9 scroll-my-10 [contain-intrinsic-size:auto_36px] [content-visibility:auto]"
          >
            <FileLine
              file={file}
              folder={review.byChange ? folderOf(file.path) : ""}
              selected={selected}
              onOpen={review.openFile}
              onMark={review.mark}
            />
          </li>
        );
      })}
    </ul>
  );
}
