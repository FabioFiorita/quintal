import type { ReactNode } from "react";
import { useLanguage } from "@/language.tsx";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@quintal/ui/shadcn/dialog";
import { DialogContent } from "@quintal/ui/web";

export function Ask({
  title,
  body,
  problem,
  children,
  ...dialog
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: string;
  problem: ReactNode;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <Dialog {...dialog}>
      <DialogContent closeLabel={t("app.close")}>
        <DialogHeader>
          <DialogTitle className="pr-8 leading-snug">{title}</DialogTitle>
          <DialogDescription>{body}</DialogDescription>
        </DialogHeader>
        {problem}
        <DialogFooter>{children}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
