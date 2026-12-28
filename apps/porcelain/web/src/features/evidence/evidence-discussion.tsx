import type { ComponentProps, ReactNode } from "react";
import { Discussion } from "@/features/comments/discussion.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { MessageIcon } from "@/ui/icons.ts";

export function EvidenceDiscussion({
  children,
  ...discussion
}: Omit<ComponentProps<typeof Discussion>, "ask" | "draft"> & { children?: ReactNode }) {
  const { t } = useLanguage();
  const { target, writing, onWriting, comments } = discussion;
  const draft = target.on === "evidence" ? `evidence ${target.evidenceId}` : "evidence";
  return (
    <>
      {writing || comments.length > 0 ? (
        <div className="max-h-1/2 shrink-0 overflow-y-auto overscroll-contain border-t bg-sunk px-4 py-3">
          <Discussion {...discussion} draft={draft} />
        </div>
      ) : null}
      <div className="flex shrink-0 items-center gap-2 border-t px-4 py-2.5">
        {children}
        <Button disabled={writing} onClick={() => onWriting(true)}>
          <MessageIcon aria-hidden="true" />
          {t("claim.comment")}
        </Button>
      </div>
    </>
  );
}
