import { useAsking, useLooked } from "@porcelain/client";
import type { Changes, TopicDetail } from "@porcelain/contracts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CopyButton } from "@/ui/copy-button.tsx";
import { Notice } from "@/ui/notice.tsx";

export function Asking({ detail, isWritten }: { detail: TopicDetail; isWritten: boolean }) {
  const { t } = useLanguage();
  const asking = useAsking(t, detail.topic, isWritten);
  if (!asking) return null;
  const { words, action, leads, copyText, ask, working, error } = asking;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg bg-sunk py-1.5 pr-1.5 pl-3">
        <p role="status" className="min-w-48 flex-1 text-pretty text-muted-foreground">
          {words}
        </p>
        {copyText ? (
          <CopyButton text={copyText} copy={t("send.copy")} copied={t("send.copied")} />
        ) : null}
        {action ? (
          <Button compact variant={leads ? "default" : "outline"} loading={working} onClick={ask}>
            {action}
          </Button>
        ) : null}
      </div>
      {error ? (
        <Notice>
          <Failure error={error} />
        </Notice>
      ) : null}
    </div>
  );
}

export function Looked({ detail, changes }: { detail: TopicDetail; changes: Changes }) {
  const { t } = useLanguage();
  const looked = useLooked(t, detail, changes);
  if (!looked) return null;
  const { words, action, look, working, error } = looked;
  return (
    <>
      <div className="flex min-h-7 items-center justify-between gap-3 text-xs text-muted-foreground">
        <p role="status">{words}</p>
        {action ? (
          <Button compact variant="ghost" loading={working} onClick={look}>
            {action}
          </Button>
        ) : null}
      </div>
      {error ? (
        <Notice>
          <Failure error={error} />
        </Notice>
      ) : null}
    </>
  );
}
