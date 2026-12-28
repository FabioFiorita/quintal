import { useChanges, useCommitChanges } from "@porcelain/client";
import { commitChangesSchema } from "@porcelain/contracts";
import { Textarea } from "@quintal/ui/shadcn/textarea";
import { useForm } from "@tanstack/react-form";
import { useCounts } from "@/features/counts.ts";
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
import { WorkingFiles } from "./working-files.tsx";

export function CommitDialog({
  topicId,
  open,
  onClose,
}: {
  topicId: string;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent closeLabel={t("app.close")}>
        <CommitForm topicId={topicId} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function CommitForm({ topicId, onDone }: { topicId: string; onDone: () => void }) {
  const { t } = useLanguage();
  const counts = useCounts();
  const commit = useCommitChanges(topicId);
  const { data: working } = useChanges(topicId, "working");
  const files = working?.files ?? [];
  const form = useForm({
    defaultValues: { message: "" },
    validators: { onSubmit: commitChangesSchema.pick({ message: true }) },
    onSubmit: ({ value }) => commit.mutate(value.message, { onSuccess: onDone }),
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      className="flex flex-col gap-4"
    >
      <DialogHeader>
        <DialogTitle>{t("commit.title")}</DialogTitle>
        <DialogDescription>{t("commit.body")}</DialogDescription>
      </DialogHeader>
      <WorkingFiles files={files} />
      <form.Field name="message">
        {(field) => (
          <>
            <Textarea
              aria-label={t("commit.message")}
              placeholder={t("commit.message")}
              value={field.state.value}
              onChange={(event) => field.handleChange(event.currentTarget.value)}
              className="min-h-24 rounded-lg bg-paper text-base"
            />
            {commit.isError ? (
              <Notice>
                <Failure error={commit.error} />
              </Notice>
            ) : null}
            <DialogFooter>
              <Button
                type="submit"
                variant="default"
                disabled={field.state.value.trim() === "" || files.length === 0}
                loading={commit.isPending}
              >
                {counts.commit(files.length)}
              </Button>
            </DialogFooter>
          </>
        )}
      </form.Field>
    </form>
  );
}
