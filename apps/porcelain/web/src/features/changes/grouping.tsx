import { madeWords, useGrouping } from "@porcelain/client";
import type { Changes } from "@porcelain/contracts";
import { Failure } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { RefreshCwIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";

function Failed({ error }: { error: unknown }) {
  const { t } = useLanguage();
  return <Notice>{error ? <Failure error={error} /> : t("changes.group.failed")}</Notice>;
}

export function NotGrouped() {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { group, working, failed, error } = useGrouping(topicId);
  return (
    <section
      aria-label={t("changes.group.title")}
      className="flex flex-col gap-3 rounded-xl border bg-raised p-4 shadow-key"
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="min-w-56 flex-1">
          <h2 className="text-base font-semibold">{t("changes.group.title")}</h2>
          <p role="status" className="mt-0.5 text-pretty text-muted-foreground">
            {t(working ? "changes.group.working" : "changes.group.body")}
          </p>
        </div>
        <Button variant="default" loading={working} onClick={group}>
          {t(failed ? "app.retry" : "changes.group")}
        </Button>
      </div>
      {failed ? <Failed error={error} /> : null}
    </section>
  );
}

export function OlderGroups({ related }: { related: NonNullable<Changes["related"]> }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { groupAgain, working } = useGrouping(topicId);
  if (related.current) return null;
  return (
    <Notice
      action={
        <Button compact variant="default" loading={working} onClick={groupAgain}>
          {t("changes.group.again")}
        </Button>
      }
    >
      {madeWords(t, related, working)}
    </Notice>
  );
}

export function Maker({ related }: { related: NonNullable<Changes["related"]> }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { groupAgain, working, failed, error } = useGrouping(topicId);
  return (
    <>
      {related.current ? (
        <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <p role="status">{madeWords(t, related, working)}</p>
          <Button compact variant="ghost" loading={working} onClick={groupAgain}>
            <RefreshCwIcon aria-hidden="true" />
            {t("changes.group.again")}
          </Button>
        </div>
      ) : null}
      {failed ? <Failed error={error} /> : null}
    </>
  );
}
