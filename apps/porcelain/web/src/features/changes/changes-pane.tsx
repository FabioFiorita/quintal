import { type FileGroup } from "@porcelain/client";
import { type ChangedFile, type Claim, folderOf, type TopicDetail } from "@porcelain/contracts";
import { useCounts } from "@/features/counts.ts";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { LineCounts } from "@/features/proof/banner.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { CheckMark } from "@/ui/check-mark.tsx";
import { SearchField } from "@/ui/fields.tsx";
import { useKeys } from "@/ui/hooks/use-keys.ts";
import { ListFilterIcon } from "@/ui/icons.ts";
import { KeyHint } from "@/ui/key-hint.tsx";
import { LongList } from "@/ui/long-list.tsx";
import { Meter } from "@/ui/meter.tsx";
import { Notice, Quiet } from "@/ui/notice.tsx";
import { Segments } from "@/ui/segments.tsx";
import { StatusMark } from "@/ui/status-mark.tsx";
import { FileLine } from "./file-line.tsx";
import { SupportingFiles } from "./supporting-files.tsx";
import { RelatedGroups } from "./related-groups.tsx";
import { useReview } from "./use-review.ts";

export function ChangesPane({ detail: { claims } }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { place, pick } = usePlace();
  const review = useReview();
  const { query, scope, problem } = review;
  const onlyLeft = review.shown === "left";
  useKeys({
    ...(review.next ? { j: review.next } : {}),
    ...(review.previous ? { k: review.previous } : {}),
    r: review.toggle,
  });
  return (
    <div className="flex h-full flex-col">
      <Summary review={review} />
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-4 pb-3 wide:px-5">
        <Segments
          label={t("changes.organize")}
          value={review.order}
          onChange={review.setOrder}
          options={[
            { value: "related", label: t("changes.organize.related") },
            { value: "claims", label: t("changes.organize.claims") },
            { value: "folders", label: t("changes.organize.folders") },
          ]}
        />
        <SearchField
          key={scope}
          label={t("files.search")}
          defaultValue={place.find}
          onChange={(event) => pick({ ...place, find: event.currentTarget.value || undefined })}
          className="min-w-32 flex-1"
        />
        <IconButton
          label={t("changes.onlyLeft")}
          aria-pressed={onlyLeft}
          onClick={() => review.setShown(onlyLeft ? "all" : "left")}
          className={
            onlyLeft ? "bg-foreground text-paper hover:bg-foreground hover:text-paper" : ""
          }
        >
          <ListFilterIcon />
        </IconButton>
      </div>
      <SupportingFiles review={review} />
      {problem ? (
        <div className="shrink-0 px-4 pt-3 wide:px-5">
          <Notice>
            <Failure error={problem} />
          </Notice>
        </div>
      ) : null}
      <div className="min-h-0 flex-1">
        <Loaded query={query}>
          {({ files }) =>
            files.length === 0 ? (
              <Quiet title={t("changes.none")}>
                <p className="text-muted-foreground">
                  {t(scope === "topic" ? "changes.none.topic" : "changes.none.working")}
                </p>
              </Quiet>
            ) : (
              <Files review={review} claims={claims} />
            )
          }
        </Loaded>
      </div>
    </div>
  );
}

type Review = ReturnType<typeof useReview>;

function Summary({ review: { inReview: files, scope, left, words } }: { review: Review }) {
  const { t } = useLanguage();
  const { pick } = usePlace();
  return (
    <div className="shrink-0 px-4 pt-4 pb-3 wide:px-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p role="status" className="font-heading text-xl font-semibold">
          {files.length > 0 ? words.left : null}
        </p>
        <Segments
          label={t("changes.scope")}
          value={scope}
          onChange={(next) => pick({ scope: next })}
          options={[
            { value: "topic", label: t("changes.scope.topic") },
            { value: "working", label: t("changes.scope.working") },
          ]}
        />
      </div>
      {files.length > 0 ? (
        <>
          <div className="mt-3">
            <Meter value={files.length - left} most={files.length} label={words.progress} />
          </div>
          <p className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
            <span>{words.progress}</span>
            <LineCounts {...words.lines} />
            <span className="ml-auto hidden items-center gap-2.5 desk:flex">
              <KeyHint keys={["J", "K"]} label={t("claims.keys.move")} />
              <KeyHint keys={["R"]} label={t("changes.keys.review")} />
            </span>
          </p>
        </>
      ) : null}
    </div>
  );
}

type Line =
  | { readonly kind: "group"; readonly group: FileGroup }
  | { readonly kind: "file"; readonly group: FileGroup; readonly file: ChangedFile };

function Files({ review, claims }: { review: Review; claims: readonly Claim[] }) {
  const { t } = useLanguage();
  const { groups, open, order, shown } = review;
  const { place } = usePlace();
  if (groups.length === 0) {
    const allDone = shown === "left" && !place.find;
    return (
      <Quiet title={allDone ? review.words.left : t("files.notFound")}>
        {allDone ? <p className="text-muted-foreground">{t("changes.allReviewed.body")}</p> : null}
      </Quiet>
    );
  }
  if (order === "related") return <RelatedGroups review={review} />;
  const lines = groups.flatMap((group): Line[] => [
    { kind: "group", group },
    ...group.files.map((file) => ({ kind: "file" as const, group, file })),
  ]);
  return (
    <LongList
      label={t("view.changes")}
      items={lines}
      keyOf={(line) => (line.kind === "group" ? `group ${line.group.key}` : line.file.path)}
      selected={open?.path}
    >
      {(line) =>
        line.kind === "group" ? (
          <GroupLine
            group={line.group}
            claim={claims.find(({ id }) => id === line.group.claimId)}
            onMark={review.mark}
          />
        ) : (
          <FileLine
            file={line.file}
            selected={line.file.path === open?.path}
            folder={line.group.claimId ? folderOf(line.file.path) : ""}
            supporting={line.file.supporting && review.supporting > 0}
            onOpen={review.openFile}
            onMark={review.mark}
          />
        )
      }
    </LongList>
  );
}

function GroupLine({
  group: { title, files },
  claim,
  onMark,
}: {
  group: FileGroup;
  claim: Claim | undefined;
  onMark: Review["mark"];
}) {
  const { t } = useLanguage();
  const counts = useCounts();
  const waiting = files.filter(({ reviewed }) => !reviewed);
  return (
    <div className="flex h-full items-end gap-2.5 pr-3 pb-1.5 pl-3">
      <CheckMark
        label={t("changes.reviewed.group", { title })}
        checked={waiting.length === 0}
        onChange={(reviewed) => onMark(reviewed ? waiting : files, reviewed)}
      />
      {claim ? <StatusMark mark={claim.status} className="mb-0.5" /> : null}
      <h2
        title={title}
        className={
          claim
            ? "flex-1 truncate font-sans text-sm font-semibold"
            : "flex-1 truncate font-mono text-xs leading-5 font-normal text-muted-foreground"
        }
      >
        {title}
      </h2>
      <span className="shrink-0 text-xs leading-5 text-muted-foreground tabular-nums">
        {waiting.length > 0 ? counts.leftHere(waiting.length) : t("changes.reviewed")}
      </span>
    </div>
  );
}
