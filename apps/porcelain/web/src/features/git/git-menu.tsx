import { useChanges, usePull, usePush } from "@porcelain/client";
import { onAnotherBranch, type Topic } from "@porcelain/contracts";
import { useState } from "react";
import { useCounts } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import {
  ChevronDownIcon,
  CommitIcon,
  DiscardIcon,
  GitBranchIcon,
  PullIcon,
  PushIcon,
} from "@/ui/icons.ts";
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
} from "@/ui/menu.tsx";
import { Notice } from "@/ui/notice.tsx";
import { CommitDialog } from "./commit-dialog.tsx";
import { DiscardDialog } from "./discard-dialog.tsx";

export function GitMenu({ topic }: { topic: Topic }) {
  const { t } = useLanguage();
  const counts = useCounts();
  const pull = usePull(topic.id);
  const push = usePush(topic.id);
  const [open, setOpen] = useState<"commit" | "discard">();
  const { data: working } = useChanges(topic.id, "working");
  const unsaved = working?.files.length ?? 0;
  const moved = onAnotherBranch(topic);
  const here = topic.worktreePath !== null && !moved;
  const state = moved ? t("git.otherBranch") : t("git.elsewhere");
  const close = () => setOpen(undefined);
  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <Button compact aria-label={t("git.menu")} loading={pull.isPending || push.isPending} />
          }
        >
          <GitBranchIcon aria-hidden="true" />
          <span className="hidden wide:inline">Git</span>
          <ChevronDownIcon aria-hidden="true" className="text-muted-foreground" />
        </MenuTrigger>
        <MenuContent align="end" className="w-60">
          <MenuGroup>
            <MenuLabel>{here ? counts.uncommitted(unsaved) : state}</MenuLabel>
            <MenuItem disabled={!here} onClick={() => pull.mutate()}>
              <PullIcon aria-hidden="true" />
              {t("git.pull")}
            </MenuItem>
            <MenuItem disabled={!here || unsaved === 0} onClick={() => setOpen("commit")}>
              <CommitIcon aria-hidden="true" />
              {t("git.commit")}
            </MenuItem>
            <MenuItem disabled={!here} onClick={() => push.mutate()}>
              <PushIcon aria-hidden="true" />
              {t("git.push")}
            </MenuItem>
          </MenuGroup>
          <MenuSeparator />
          <MenuItem
            variant="destructive"
            disabled={!here || unsaved === 0}
            onClick={() => setOpen("discard")}
          >
            <DiscardIcon aria-hidden="true" />
            {t("git.discard")}
          </MenuItem>
        </MenuContent>
      </Menu>
      <Refused title={t("git.pull.failed")} change={pull} />
      <Refused title={t("git.push.failed")} change={push} />
      <CommitDialog topicId={topic.id} open={open === "commit"} onClose={close} />
      <DiscardDialog topicId={topic.id} open={open === "discard"} onClose={close} />
    </>
  );
}

function Refused({
  title,
  change,
}: {
  title: string;
  change: { readonly error: Error | null; readonly reset: () => void };
}) {
  const { t } = useLanguage();
  return (
    <Dialog
      open={change.error !== null}
      onOpenChange={(open) => (open ? undefined : change.reset())}
    >
      <DialogContent closeLabel={t("app.close")}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <Notice>
          <Failure error={change.error} />
        </Notice>
      </DialogContent>
    </Dialog>
  );
}
