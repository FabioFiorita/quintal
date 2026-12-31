import type { ComponentProps, ReactNode } from "react";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { MessageIcon } from "@/ui/icons.ts";
import { Discussion } from "./discussion.tsx";

export function ProofDiscussion({
  children,
  hideStart,
  ...discussion
}: Omit<ComponentProps<typeof Discussion>, "ask"> & { children?: ReactNode; hideStart?: boolean }) {
  const { t } = useLanguage();
  const { writing, onWriting, comments } = discussion;
  return (
    <>
      {writing || comments.length > 0 ? (
        <div className="max-h-1/2 shrink-0 overflow-y-auto overscroll-contain border-t bg-sunk px-4 py-3">
          <Discussion {...discussion} />
        </div>
      ) : null}
      {hideStart ? null : (
        <div className="flex shrink-0 items-center gap-2 border-t px-4 py-2.5">
          {children}
          <Button disabled={writing} onClick={() => onWriting(true)}>
            <MessageIcon aria-hidden="true" />
            {t("comment.start")}
          </Button>
        </div>
      )}
    </>
  );
}
