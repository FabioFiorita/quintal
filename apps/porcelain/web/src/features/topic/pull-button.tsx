import { useCanPull, usePull } from "@porcelain/client";
import type { Topic } from "@porcelain/contracts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogHeader, DialogTitle } from "@quintal/ui/shadcn/dialog";
import { DialogContent } from "@quintal/ui/web";
import { PullIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";

export function PullButton({ topic: { id, headSha } }: { topic: Topic }) {
  const { t } = useLanguage();
  const { data: waits } = useCanPull(id, headSha);
  const { mutate, isPending, error, reset } = usePull(id);
  return (
    <>
      {waits ? (
        <Button compact title={t("git.pull.waits")} loading={isPending} onClick={() => mutate()}>
          <PullIcon aria-hidden="true" />
          {t("git.pull")}
        </Button>
      ) : null}
      <Dialog open={error !== null} onOpenChange={(open) => (open ? undefined : reset())}>
        <DialogContent closeLabel={t("app.close")}>
          <DialogHeader>
            <DialogTitle>{t("git.pull.failed")}</DialogTitle>
          </DialogHeader>
          <Notice>
            <Failure error={error} />
          </Notice>
        </DialogContent>
      </Dialog>
    </>
  );
}
