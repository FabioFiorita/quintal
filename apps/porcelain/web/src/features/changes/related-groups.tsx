import { describeGroup, type FileGroup, madeWords, useGrouping } from "@porcelain/client";
import { type ChangedFile, type Changes, folderOf } from "@porcelain/contracts";
import { useCounts } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { LineCounts } from "@/features/proof/banner.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CheckMark } from "@/ui/check-mark.tsx";
import { ChevronRightIcon, RefreshCwIcon } from "@/ui/icons.ts";
import { Notice, Quiet } from "@/ui/notice.tsx";
import { reveal } from "@/ui/reveal.ts";
import { Row } from "@/ui/row.tsx";
import { FileLine } from "./file-line.tsx";
import type { useReview } from "./use-review.ts";

type Review = ReturnType<typeof useReview>;

export function RelatedGroups({ review }: { review: Review }) {
  const { groups, query } = review;
  const related = query.data?.related;
  if (!related) return <NotGrouped files={review.inReview.length} />;
  return (
    <div className="h-full overflow-y-auto overscroll-contain px-3 pt-2.5 pb-5 wide:px-4">
      <Maker related={related} />
      <div className="mt-2.5 flex flex-col gap-2.5">
        {groups.map((group) => (
          <Group key={group.key} group={group} review={review} />
        ))}
      </div>
    </div>
  );
}

function Failed({ error }: { error: unknown }) {
  const { t } = useLanguage();
  return <Notice>{error ? <Failure error={error} /> : t("changes.group.failed")}</Notice>;
}

function NotGrouped({ files }: { files: number }) {
  const { t } = useLanguage();
  const counts = useCounts();
  const { topicId } = usePlace();
  const { group, working, failed, error } = useGrouping(topicId);
  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <Quiet picture={<Example />} title={t("changes.group.title", { files: counts.files(files) })}>
        <p role="status" className="text-base text-pretty text-muted-foreground">
          {t(working ? "changes.group.working" : "changes.group.body")}
        </p>
        {failed ? <Failed error={error} /> : null}
        <Button variant="default" loading={working} onClick={group}>
          {t(failed ? "app.retry" : "changes.group")}
        </Button>
      </Quiet>
    </div>
  );
}

const exampleGroups = [
  { title: "w-36", files: ["w-20", "w-16"], done: true },
  { title: "w-28", files: ["w-24"], done: false },
] as const;

function Example() {
  return (
    <div aria-hidden="true" className="mb-3 flex w-60 flex-col gap-2">
      {exampleGroups.map(({ title, files, done }) => (
        <div
          key={title}
          className="flex flex-col gap-2.5 rounded-xl border bg-raised p-3 shadow-key"
        >
          <div className="flex items-center gap-2.5">
            <span className={`size-3.5 rounded-xs ${done ? "bg-celadon" : "bg-groove"}`} />
            <span className={`h-2 rounded-xs bg-edge ${title}`} />
          </div>
          {files.map((width) => (
            <span key={width} className={`ml-6 h-1.5 rounded-xs bg-groove ${width}`} />
          ))}
        </div>
      ))}
    </div>
  );
}

function Maker({ related }: { related: NonNullable<Changes["related"]> }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { groupAgain, working, failed, error } = useGrouping(topicId);
  const { current } = related;
  const words = madeWords(t, related, working);
  const again = (
    <Button compact variant={current ? "ghost" : "default"} loading={working} onClick={groupAgain}>
      {current ? <RefreshCwIcon aria-hidden="true" /> : null}
      {t("changes.group.again")}
    </Button>
  );
  return (
    <div className="flex flex-col gap-2">
      {current ? (
        <div className="flex items-center justify-between gap-3 pl-1 text-xs text-muted-foreground">
          <p role="status">{words}</p>
          {again}
        </div>
      ) : (
        <Notice action={again}>{words}</Notice>
      )}
      {failed ? <Failed error={error} /> : null}
    </div>
  );
}

function Group({ group, review }: { group: FileGroup; review: Review }) {
  const language = useLanguage();
  const { title, summary, done, toMark, state, readFirst, fold } = describeGroup(language, group);
  const { t } = language;
  return (
    <section
      aria-label={title}
      className={
        done
          ? "rounded-xl border border-transparent bg-sunk p-1.5"
          : "rounded-xl border bg-raised p-1.5 shadow-key"
      }
    >
      <div className="flex items-start gap-2.5 pt-2 pr-2 pb-2 pl-3">
        <CheckMark
          label={t("changes.reviewed.group", { title })}
          checked={done}
          onChange={(reviewed) => review.mark(toMark, reviewed)}
          className="mt-0.5"
        />
        <div className="flex-1">
          <h2
            className={`text-base/6 font-semibold text-pretty wrap-anywhere ${done ? "text-muted-foreground" : ""}`}
          >
            {title}
          </h2>
          {summary ? (
            <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{summary}</p>
          ) : null}
        </div>
        <span className="shrink-0 text-xs leading-6 text-muted-foreground tabular-nums">
          {state}
        </span>
      </div>
      {readFirst ? (
        <h3 className="pt-0.5 pb-1 pl-3 font-sans text-xs font-medium text-celadon-ink">
          {t("changes.group.first")}
        </h3>
      ) : null}
      <FileLines files={group.first} review={review} />
      {fold ? (
        <Row
          selected={false}
          aria-expanded={fold.open}
          onClick={() => review.fold(group.foldKey)}
          className="group h-9 items-center gap-2.5 py-0"
        >
          <span className="grid size-5 shrink-0 place-items-center text-muted-foreground">
            <ChevronRightIcon
              aria-hidden="true"
              className="size-4 transition-transform group-aria-expanded:rotate-90"
            />
          </span>
          <span className="flex-1 truncate text-muted-foreground">{fold.words}</span>
          <LineCounts {...fold} />
        </Row>
      ) : null}
      <FileLines files={group.unfolded} review={review} />
      {group.supporting.length > 0 ? (
        <h3 className="pt-2 pb-1 pl-3 font-sans text-xs font-medium text-muted-foreground">
          {t("changes.supporting")}
        </h3>
      ) : null}
      <FileLines files={group.supporting} review={review} />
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
              folder={folderOf(file.path)}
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
