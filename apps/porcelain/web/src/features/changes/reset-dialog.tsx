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
import type { Review } from "./use-review.ts";

export function ResetDialog({
  review,
  open,
  onOpen,
}: {
  review: Review;
  open: boolean;
  onOpen: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  return (
    <Dialog open={open} onOpenChange={onOpen}>
      <DialogContent closeLabel={t("app.close")}>
        <DialogHeader>
          <DialogTitle>{t("changes.reset.title")}</DialogTitle>
          <DialogDescription>{t("changes.reset.body")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="default"
            onClick={() => {
              onOpen(false);
              review.reset();
            }}
          >
            {t("changes.reset")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
