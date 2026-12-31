import type { DescribedPart } from "@porcelain/client";
import { type ChangedFile, folderOf } from "@porcelain/contracts";
import { LineCounts } from "@/features/proof/banner.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { CheckMark } from "@/ui/check-mark.tsx";
import { ChevronRightIcon } from "@/ui/icons.ts";
import { reveal } from "@/ui/reveal.ts";
import { Row } from "@/ui/row.tsx";
import { FileLine } from "./file-line.tsx";
import type { Review } from "./use-review.ts";

const colors = {
  celadon: "text-celadon-ink",
  quiet: "text-muted-foreground",
} satisfies Record<DescribedPart["tone"], string>;

export function GroupPart({ part, review }: { part: DescribedPart; review: Review }) {
  const { heading, note, isNamed, isInside, divides, folds, drawn, tone } = part;
  return (
    <div className={isInside ? "ml-5 border-l border-border pl-1" : undefined}>
      {divides ? <div className="mx-3 my-1.5 border-t border-border/60" /> : null}
      {heading && isNamed ? (
        <div className="mx-3 mt-2 border-t border-border/60 pt-2.5 pb-1">
          <h3 className="text-sm font-semibold text-pretty">{heading}</h3>
          {note ? <p className="text-xs/5 text-pretty text-muted-foreground">{note}</p> : null}
        </div>
      ) : heading ? (
        <h3 className={`pt-1.5 pb-1 pl-3 font-sans text-xs font-medium ${colors[tone]}`}>
          {heading}
        </h3>
      ) : null}
      {folds ? <FoldedRow part={part} review={review} /> : null}
      <FileLines files={drawn} review={review} />
    </div>
  );
}

function FoldedRow({ part, review }: { part: DescribedPart; review: Review }) {
  const { t } = useLanguage();
  const { words, note, number, stands } = part;
  const waits = review.waitingOn(part.files);
  return (
    <div className="relative">
      <CheckMark
        label={t("changes.reviewed.file", { path: words })}
        checked={part.reviewed}
        onChange={(next) => review.mark(part.files, next)}
        className="absolute top-2 left-3 z-1"
      />
      <Row
        selected={false}
        aria-expanded={part.open}
        onClick={() => review.fold(part.key)}
        className="group items-start gap-2.5 py-2 pl-10"
      >
        <span className="min-w-0 flex-1">
          <span
            className={`flex items-start gap-1 ${stands ? "font-medium" : "text-muted-foreground"}`}
          >
            <span className="min-w-0 text-pretty">{words}</span>
            <ChevronRightIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-aria-expanded:rotate-90"
            />
          </span>
          {note ? (
            <span className="block text-xs text-pretty text-muted-foreground">{note}</span>
          ) : null}
          {waits ? <span className="block text-xs font-medium text-amber-ink">{waits}</span> : null}
        </span>
        <span className="flex h-5 shrink-0 items-center gap-2.5">
          {number ? (
            <span className="text-xs text-muted-foreground tabular-nums">{number}</span>
          ) : null}
          <span className={number ? "max-wide:hidden" : undefined}>
            <LineCounts additions={part.additions} deletions={part.deletions} />
          </span>
        </span>
      </Row>
    </div>
  );
}

const nearest = 3;

function shortFolder(path: string) {
  const folders = folderOf(path).split("/");
  return folders.length > nearest ? `…/${folders.slice(-nearest).join("/")}` : folders.join("/");
}

function FileLines({ files, review }: { files: readonly ChangedFile[]; review: Review }) {
  const { place } = usePlace();
  if (files.length === 0) return null;
  return (
    <ul>
      {files.map((file) => {
        const selected = file.path === review.open?.path;
        return (
          <li
            key={file.path}
            ref={selected && !place.from ? reveal : undefined}
            className="h-9 scroll-my-10 [contain-intrinsic-size:auto_36px] [content-visibility:auto]"
          >
            <FileLine
              file={file}
              folder={review.byChange ? shortFolder(file.path) : ""}
              waits={review.waitingOn([file])}
              selected={selected}
              onReach={review.pointAt}
              onOpen={review.openFile}
              onMark={review.mark}
            />
          </li>
        );
      })}
    </ul>
  );
}
