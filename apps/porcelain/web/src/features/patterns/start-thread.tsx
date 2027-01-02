import { type Goal, starterWords, useStartThread } from "@porcelain/client";
import type { StartThread as Thread, ThreadStarter } from "@porcelain/contracts";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@quintal/ui/shadcn/dialog";
import { Textarea } from "@quintal/ui/shadcn/textarea";
import { DialogContent } from "@quintal/ui/web";
import { useState } from "react";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Notice } from "@/ui/notice.tsx";
import { Segments } from "@/ui/segments.tsx";

export function StartThread({
  projectId,
  starter,
  threads,
  onClose,
}: {
  projectId: string;
  starter: NonNullable<ThreadStarter>;
  threads: { look: Thread; match: Thread | undefined };
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [goal, setGoal] = useState<Goal>("look");
  const [written, write] = useState<Partial<Record<Goal, string>>>({});
  const { mutate, data: started, error, isPending } = useStartThread(projectId);
  const thread = threads[goal] ?? threads.look;
  const text = written[goal] ?? thread.text;
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent closeLabel={t("app.close")} className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="pr-8">{t("patterns.thread.title")}</DialogTitle>
          <DialogDescription>{starterWords(t, starter)}</DialogDescription>
        </DialogHeader>
        {started ? (
          <p role="status">{t("patterns.thread.started")}</p>
        ) : (
          <>
            {threads.match ? (
              <Segments
                label={t("patterns.goal")}
                value={goal}
                options={[
                  { value: "look", label: t("patterns.goal.look") },
                  { value: "match", label: t("patterns.goal.match") },
                ]}
                onChange={setGoal}
                className="w-fit"
              />
            ) : null}
            <Textarea
              aria-label={t("patterns.thread.message")}
              value={text}
              onChange={(event) => write({ ...written, [goal]: event.currentTarget.value })}
              className="h-[46vh] resize-none bg-sunk [field-sizing:fixed]"
            />
            {error || started === false ? (
              <Notice>{error ? <Failure error={error} /> : t("patterns.thread.failed")}</Notice>
            ) : null}
          </>
        )}
        <DialogFooter>
          {started ? (
            <Button onClick={onClose}>{t("app.close")}</Button>
          ) : (
            <Button
              variant="default"
              disabled={text.trim() === ""}
              loading={isPending}
              onClick={() => mutate({ ...thread, text: text.trim() })}
            >
              {t("patterns.thread.start")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
