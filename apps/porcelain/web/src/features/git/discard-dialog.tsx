import { useChanges, useDiscard } from "@porcelain/client";
import type { Discarded } from "@porcelain/contracts";
import { useState } from "react";
import { useCounts } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CopyButton } from "@/ui/copy-button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/ui/dialog.tsx";
import { Notice } from "@/ui/notice.tsx";
import { WorkingFiles } from "./working-files.tsx";

const mostAtOnce = 200;

export function DiscardDialog({
  topicId,
  open,
  onClose,
}: {
  topicId: string;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [discarded, setDiscarded] = useState<Discarded["discarded"]>();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        setDiscarded(undefined);
        onClose();
      }}
    >
      <DialogContent closeLabel={t("app.close")}>
        {discarded ? (
          <Kept discarded={discarded} />
        ) : (
          <Confirm topicId={topicId} onDiscarded={setDiscarded} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Confirm({
  topicId,
  onDiscarded,
}: {
  topicId: string;
  onDiscarded: (discarded: Discarded["discarded"]) => void;
}) {
  const { t } = useLanguage();
  const counts = useCounts();
  const discard = useDiscard(topicId);
  const { data: working } = useChanges(topicId, "working");
  const files = working?.files.slice(0, mostAtOnce) ?? [];
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("discard.question")}</DialogTitle>
        <DialogDescription>{t("discard.body")}</DialogDescription>
      </DialogHeader>
      <WorkingFiles files={files} />
      {discard.isError ? (
        <Notice>
          <Failure error={discard.error} />
        </Notice>
      ) : null}
      <DialogFooter>
        <Button
          variant="destructive"
          disabled={files.length === 0}
          loading={discard.isPending}
          onClick={() =>
            discard.mutate(
              files.map(({ path }) => path),
              { onSuccess: ({ discarded }) => onDiscarded(discarded) },
            )
          }
        >
          {counts.discard(files.length)}
        </Button>
      </DialogFooter>
    </>
  );
}

function Kept({ discarded }: { discarded: Discarded["discarded"] }) {
  const { t } = useLanguage();
  const kept = discarded.filter(({ blob }) => blob !== null);
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("discard.done")}</DialogTitle>
        <DialogDescription>
          {t(kept.length > 0 ? "discard.kept" : "discard.none")}
        </DialogDescription>
      </DialogHeader>
      <ul className="max-h-72 overflow-y-auto overscroll-contain">
        {kept.map(({ path, blob }) => (
          <li key={path} className="flex items-center gap-3 border-b py-1.5 last:border-0">
            <span className="flex-1 truncate font-mono text-xs" title={path}>
              {path}
            </span>
            <CopyButton
              text={`git cat-file -p ${blob}`}
              copy={t("discard.copy")}
              copied={t("send.copied")}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
