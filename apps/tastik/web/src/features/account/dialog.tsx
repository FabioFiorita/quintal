import { useLanguage } from "../../language.tsx";
import { Dialog, DialogContent, DialogTitle } from "../../ui/dialog.tsx";
import { useMinWidth } from "../../ui/hooks/media-query.ts";
import type { AccountSection } from "../workspace/dialogs.ts";
import { AccountFooter, AccountPanels, AccountSettings, AccountTabs } from "./settings.tsx";

const sidebarWidth = 640;

export function AccountDialog({
  open,
  section,
  onSectionChange,
  onOpenChange,
}: {
  open: boolean;
  section: AccountSection;
  onSectionChange: (section: AccountSection) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  const sidebar = useMinWidth(sidebarWidth);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} closeOnOutsidePress={false}>
      <DialogContent
        className="flex h-[min(620px,85dvh)] max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl lg:max-w-3xl lg:flex-row"
        closeLabel={t("app.close")}
      >
        <AccountSettings
          section={section}
          onSectionChange={onSectionChange}
          orientation={sidebar ? "vertical" : "horizontal"}
          className="min-h-0 flex-1 gap-0 lg:flex-row"
        >
          <div className="grid shrink-0 gap-3 px-3 pt-4 lg:flex lg:w-52 lg:flex-col lg:gap-4 lg:border-r lg:bg-sidebar lg:px-3 lg:pt-5 lg:pb-3">
            <DialogTitle className="flex h-9 items-center px-1 pr-10 font-heading text-lg lg:px-2.5 lg:pr-0">
              {t("account.title")}
            </DialogTitle>
            <AccountTabs orientation={sidebar ? "vertical" : "horizontal"} />
            {sidebar ? <AccountFooter layout="sidebar" className="mt-auto" /> : null}
          </div>
          <div className="grid min-h-0 flex-1 content-start gap-7 overflow-y-auto overscroll-contain px-3 py-4 lg:p-6 lg:pt-14">
            <AccountPanels />
            {sidebar ? null : <AccountFooter layout="below" className="border-t pt-3" />}
          </div>
        </AccountSettings>
      </DialogContent>
    </Dialog>
  );
}
