import { agentCalled, type Approval } from "@porcelain/client";
import type { Topic } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { draftsOf } from "@/features/comments/drafts.ts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/ui/dialog.tsx";
import { Notice } from "@/ui/notice.tsx";

export function ApproveDialog({
  approval,
  topic,
  seenSha,
  onClose,
}: {
  approval: Approval;
  topic: Topic;
  seenSha: string | undefined;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const { unread, goesWithIt, sending, error, approve } = approval;
  const sha = seenSha ?? topic.headSha;
  const hasMoved = seenSha !== undefined && approval.hasMoved(seenSha);
  const drafts = seenSha === undefined ? [] : draftsOf(topic.id);
  return (
    <Dialog open={seenSha !== undefined} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent closeLabel={t("app.close")}>
        <DialogHeader>
          <DialogTitle>{t("approve.title")}</DialogTitle>
          <DialogDescription>
            {t("approve.body", { agent: agentCalled(t, topic), sha: sha.slice(0, 9) })}
          </DialogDescription>
        </DialogHeader>
        {unread.length > 0 ? <Listed title={t("approve.unread")} items={unread} /> : null}
        {goesWithIt.length > 0 ? (
          <Listed title={t("approve.goesWithIt")} items={goesWithIt} />
        ) : null}
        {drafts.length > 0 ? (
          <Notice>
            {t("approve.draft")}
            {drafts.map((words) => (
              <q key={words} className="mt-1 line-clamp-2 block">
                {words}
              </q>
            ))}
          </Notice>
        ) : null}
        {hasMoved ? (
          <Notice>{t("approve.moved")}</Notice>
        ) : error ? (
          <Notice>
            <Failure error={error} />
          </Notice>
        ) : null}
        <DialogFooter>
          {hasMoved ? (
            <Button onClick={onClose}>{t("app.close")}</Button>
          ) : (
            <Button
              variant="default"
              loading={sending}
              onClick={() => approve(sha, { onSuccess: onClose })}
            >
              {t(error ? "app.retry" : "approve.approve")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Listed({ title, items }: { title: ReactNode; items: readonly string[] }) {
  return (
    <section className="flex flex-col gap-1 text-sm">
      <h3 className="font-sans text-sm font-semibold">{title}</h3>
      <ul className="text-muted-foreground">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
