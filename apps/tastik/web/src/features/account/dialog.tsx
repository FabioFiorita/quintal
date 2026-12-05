import { useLanguage } from "../../language.tsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../ui/dialog.tsx";
import type { AccountSection } from "../workspace/dialogs.ts";
import { AccountSettings } from "./settings.tsx";

export function AccountDialog({
  open,
  section,
  onOpenChange,
}: {
  open: boolean;
  section: AccountSection;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[88dvh] gap-5 overflow-y-auto sm:max-w-xl"
        closeLabel={t("app.close")}
      >
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">{t("account.title")}</DialogTitle>
        </DialogHeader>
        <AccountSettings focus={section} />
      </DialogContent>
    </Dialog>
  );
}
