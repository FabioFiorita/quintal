import { type AskedApproval, useAskedApproval } from "@porcelain/client";
import type { ReactNode } from "react";
import { draftsOf } from "@/features/comments/drafts.ts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@quintal/ui/shadcn/dialog";
import { DialogContent } from "@quintal/ui/web";
import { Notice } from "@/ui/notice.tsx";

export function ApproveDialog(asked: AskedApproval) {
  const { t } = useLanguage();
  const approval = useAskedApproval(useLanguage(), asked);
  const { open, unread, goesWithIt, uncommitted, hasMoved, error } = approval;
  const drafts = open ? draftsOf(asked.topic.id) : [];
  return (
    <Dialog open={open} onOpenChange={(opened) => (opened ? undefined : asked.onClose())}>
      <DialogContent closeLabel={t("app.close")}>
        <DialogHeader>
          <DialogTitle>{t("approve.title")}</DialogTitle>
          <DialogDescription>{approval.body}</DialogDescription>
        </DialogHeader>
        {unread.length > 0 ? <Listed title={t("approve.unread")} items={unread} /> : null}
        {goesWithIt ? <Listed title={t("approve.goesWithIt")} items={[goesWithIt]} /> : null}
        {uncommitted ? <Notice>{uncommitted}</Notice> : null}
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
            <Button onClick={asked.onClose}>{t("app.close")}</Button>
          ) : (
            <Button variant="default" loading={approval.sending} onClick={approval.approve}>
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
