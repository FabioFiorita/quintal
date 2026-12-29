import { madeWords, useGrouping, useRegrouping } from "@porcelain/client";
import { type ChangedFile, type Changes, nameOf } from "@porcelain/contracts";
import { useCounts } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { RefreshCwIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";

const mostNamed = 3;

function Failed({ error }: { error: unknown }) {
  const { t } = useLanguage();
  return <Notice>{error ? <Failure error={error} /> : t("changes.group.failed")}</Notice>;
}

export function NotGrouped() {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { group, working, failed, error } = useGrouping(topicId);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3 rounded-lg bg-sunk py-1.5 pr-1.5 pl-3">
        <p role="status" className="flex-1 text-pretty text-muted-foreground">
          {t(working ? "changes.group.working" : "changes.group.body")}
        </p>
        <Button compact variant="default" loading={working} onClick={group}>
          {t(failed ? "app.retry" : "changes.group")}
        </Button>
      </div>
      {failed ? <Failed error={error} /> : null}
    </div>
  );
}

export function NewCommits({ changes }: { changes: Changes }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { failed, words, retry } = useRegrouping(t, topicId, changes);
  if (!failed) {
    return (
      <p role="status" className="px-4.5 text-pretty text-muted-foreground">
        {words}
      </p>
    );
  }
  return (
    <Notice
      action={
        <Button compact variant="default" onClick={retry}>
          {t("app.retry")}
        </Button>
      }
    >
      {words}
    </Notice>
  );
}

export function Returned({ files }: { files: readonly ChangedFile[] }) {
  const { returned: words } = useCounts();
  const { show } = usePlace();
  const returned = files.filter((file) => file.returned);
  if (returned.length === 0) return null;
  return (
    <Notice>
      {words(returned.length)}{" "}
      {returned.slice(0, mostNamed).map(({ path }) => (
        <button
          key={path}
          type="button"
          title={path}
          onClick={() => show({ path })}
          className="mr-2 font-medium underline underline-offset-2"
        >
          {nameOf(path)}
        </button>
      ))}
      {returned.length > mostNamed ? "…" : null}
    </Notice>
  );
}

export function Maker({ related }: { related: NonNullable<Changes["related"]> }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { groupAgain, working, failed, error } = useGrouping(topicId);
  return (
    <>
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <p role="status">{madeWords(t, related, working)}</p>
        <Button compact variant="ghost" loading={working} onClick={groupAgain}>
          <RefreshCwIcon aria-hidden="true" />
          {t("changes.group.again")}
        </Button>
      </div>
      {failed ? <Failed error={error} /> : null}
    </>
  );
}
