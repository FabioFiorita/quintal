import { useChanges } from "@porcelain/client";
import type { ChangedFile, ChangeGroup, Changes, TopicDetail } from "@porcelain/contracts";
import { useMediaQuery } from "@quintal/ui/web";
import { nameOf } from "@/features/claims/status-words.ts";
import { useCounts } from "@/features/counts.ts";
import { Loaded } from "@/features/loaded.tsx";
import { LineCounts } from "@/features/proof/banner.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { useKept } from "@/ui/hooks/use-kept.ts";
import { Quiet } from "@/ui/notice.tsx";
import { Row } from "@/ui/row.tsx";
import { Segments } from "@/ui/segments.tsx";
import { StatusMark } from "@/ui/status-mark.tsx";

const orders = ["claims", "folders"] as const;

export function ChangesPane({ detail }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { topicId, place, pick } = usePlace();
  const scope = place.scope ?? "topic";
  const [order, setOrder] = useKept("porcelain.changes", orders);
  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-13 shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2 wide:px-5">
        <Segments
          label={t("changes.scope")}
          value={scope}
          onChange={(next) => pick({ scope: next })}
          options={[
            { value: "topic", label: t("changes.scope.topic") },
            { value: "working", label: t("changes.scope.working") },
          ]}
        />
        <Segments
          label={t("changes.organize")}
          value={order}
          onChange={setOrder}
          options={[
            { value: "claims", label: t("changes.organize.claims") },
            { value: "folders", label: t("changes.organize.folders") },
          ]}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <Loaded query={useChanges(topicId, scope)}>
          {(changes) => <Groups detail={detail} changes={changes} byClaim={order === "claims"} />}
        </Loaded>
      </div>
    </div>
  );
}

const folderOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf("/"))) || "/";

function byFolder(files: readonly ChangedFile[]): ChangeGroup[] {
  return [...Map.groupBy(files, ({ path }) => folderOf(path))].map(([title, inside]) => ({
    title,
    claimId: null,
    paths: inside.map(({ path }) => path),
  }));
}

function Groups({
  detail: { claims },
  changes: { scope, files, groups },
  byClaim,
}: {
  detail: TopicDetail;
  changes: Changes;
  byClaim: boolean;
}) {
  const { t } = useLanguage();
  const counts = useCounts();
  const { place, show } = usePlace();
  const wide = useMediaQuery("(min-width: 900px)");
  const selected = place.path ?? (wide ? groups[0]?.paths[0] : undefined);
  const fileAt = new Map(files.map((file) => [file.path, file]));
  const total = (key: "additions" | "deletions") => files.reduce((sum, file) => sum + file[key], 0);

  if (files.length === 0) {
    return (
      <Quiet title={t("changes.none")}>
        <p className="text-muted-foreground">
          {t(scope === "topic" ? "changes.none.topic" : "changes.none.working")}
        </p>
      </Quiet>
    );
  }
  return (
    <div className="px-2 py-3 wide:px-3">
      <p className="flex items-center gap-3 px-3 pb-2">
        <span className="font-semibold">{counts.files(files.length)}</span>
        <LineCounts additions={total("additions")} deletions={total("deletions")} />
      </p>
      {(byClaim ? groups : byFolder(files)).map(({ title, claimId, paths }) => {
        const claim = claims.find(({ id }) => id === claimId);
        return (
          <section key={claimId ?? title} aria-label={title} className="mt-2 mb-3">
            <h2 className="flex items-center gap-2 px-3 py-1.5 font-sans text-sm font-semibold">
              {claim ? <StatusMark mark={claim.status} /> : null}
              <span
                className={
                  claim
                    ? "truncate"
                    : "truncate font-mono text-xs font-normal text-muted-foreground"
                }
              >
                {title}
              </span>
            </h2>
            {paths.map((path) => {
              const file = fileAt.get(path);
              return file ? (
                <Row
                  key={path}
                  selected={path === selected}
                  onClick={() => show({ scope: place.scope, path })}
                  className="h-9 items-center gap-2.5 py-0"
                >
                  <span className="shrink-0">{nameOf(path)}</span>
                  <span className="flex-1 truncate text-xs text-muted-foreground">
                    {byClaim && claim ? folderOf(path) : ""}
                  </span>
                  <Status status={file.status} />
                  <LineCounts {...file} />
                </Row>
              ) : null;
            })}
          </section>
        );
      })}
    </div>
  );
}

function Status({ status }: { status: ChangedFile["status"] }) {
  const { t } = useLanguage();
  if (status === "modified") return null;
  return <span className="shrink-0 text-xs text-muted-foreground">{t(`changes.${status}`)}</span>;
}
