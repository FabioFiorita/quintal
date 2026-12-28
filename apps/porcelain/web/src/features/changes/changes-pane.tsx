import type { ChangedFile, Claim, TopicDetail } from "@porcelain/contracts";
import { Input } from "@quintal/ui/shadcn/input";
import { nameOf } from "@/features/claims/status-words.ts";
import { useCounts } from "@/features/counts.ts";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { LineCounts } from "@/features/proof/banner.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { CheckMark } from "@/ui/check-mark.tsx";
import { useKeys } from "@/ui/hooks/use-keys.ts";
import { KeyHint } from "@/ui/key-hint.tsx";
import { LongList } from "@/ui/long-list.tsx";
import { Meter } from "@/ui/meter.tsx";
import { Notice, Quiet } from "@/ui/notice.tsx";
import { Row } from "@/ui/row.tsx";
import { Segments } from "@/ui/segments.tsx";
import { StatusMark } from "@/ui/status-mark.tsx";
import { folderOf, type FileGroup } from "./arrange.ts";
import { useReview } from "./use-review.ts";

export function ChangesPane({ detail: { claims } }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { place, pick } = usePlace();
  const review = useReview();
  const { query, scope, problem } = review;
  useKeys({
    ...(review.next ? { j: review.next } : {}),
    ...(review.previous ? { k: review.previous } : {}),
    r: review.toggle,
  });
  return (
    <div className="flex h-full flex-col">
      <Summary review={review} />
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-4 pb-3 wide:px-5">
        <Input
          key={scope}
          type="search"
          aria-label={t("files.search")}
          placeholder={t("files.search")}
          defaultValue={place.find}
          onChange={(event) => pick({ ...place, find: event.currentTarget.value || undefined })}
          className="h-8 min-w-40 flex-1 bg-raised text-sm"
        />
        <Segments
          label={t("changes.shown")}
          value={review.shown}
          onChange={review.setShown}
          options={[
            { value: "all", label: t("changes.shown.all") },
            { value: "left", label: t("changes.shown.left") },
          ]}
        />
        <Segments
          label={t("changes.organize")}
          value={review.order}
          onChange={review.setOrder}
          options={[
            { value: "claims", label: t("changes.organize.claims") },
            { value: "folders", label: t("changes.organize.folders") },
          ]}
        />
      </div>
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

function Summary({ review: { query, scope, left } }: { review: Review }) {
  const { t } = useLanguage();
  const counts = useCounts();
  const { pick } = usePlace();
  const files = query.data?.files ?? [];
  const total = (key: "additions" | "deletions") => files.reduce((sum, file) => sum + file[key], 0);
  const words = left === 0 ? t("changes.allReviewed") : counts.left(left);
  const progress = t("changes.progress", {
    done: counts.format(files.length - left),
    total: counts.format(files.length),
  });
  return (
    <div className="shrink-0 px-4 pt-4 pb-3 wide:px-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p role="status" className="font-heading text-xl font-semibold">
          {files.length > 0 ? words : null}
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
            <Meter value={files.length - left} most={files.length} label={progress} />
          </div>
          <p className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
            <span>{progress}</span>
            <LineCounts additions={total("additions")} deletions={total("deletions")} />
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
  const { groups, files, open, shown } = review;
  const { place } = usePlace();
  if (files.length === 0) {
    const allDone = shown === "left" && !place.find;
    return (
      <Quiet title={t(allDone ? "changes.allReviewed" : "files.notFound")}>
        {allDone ? <p className="text-muted-foreground">{t("changes.allReviewed.body")}</p> : null}
      </Quiet>
    );
  }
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

function FileLine({
  file,
  folder,
  selected,
  onOpen,
  onMark,
}: {
  file: ChangedFile;
  folder: string;
  selected: boolean;
  onOpen: (file: ChangedFile) => void;
  onMark: Review["mark"];
}) {
  const { t } = useLanguage();
  const { path, status, reviewed } = file;
  return (
    <div className="relative flex h-full items-center">
      <CheckMark
        label={t("changes.reviewed.file", { path })}
        checked={reviewed}
        onChange={(next) => onMark([file], next)}
        className="absolute left-3"
      />
      <Row
        selected={selected}
        onClick={() => onOpen(file)}
        className="h-full items-center gap-2.5 py-0 pl-10"
      >
        <span className={reviewed ? "shrink-0 text-muted-foreground" : "shrink-0"}>
          {nameOf(path)}
        </span>
        <span className="flex-1 truncate text-xs text-muted-foreground">{folder}</span>
        {status === "modified" ? null : (
          <span className="shrink-0 text-xs text-muted-foreground">{t(`changes.${status}`)}</span>
        )}
        <LineCounts {...file} />
      </Row>
    </div>
  );
}
