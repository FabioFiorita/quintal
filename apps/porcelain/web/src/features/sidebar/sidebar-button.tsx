import { useState } from "react";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { MenuIcon, PanelLeftIcon, XIcon } from "@/ui/icons.ts";
import { Sheet, SheetContent, SheetTitle } from "@/ui/sheet.tsx";
import { useDock, useSidebarFits } from "./dock.ts";
import { Sidebar } from "./sidebar.tsx";

export function SidebarButton() {
  const { t } = useLanguage();
  const { isOpen, toggle } = useDock();
  if (!useSidebarFits()) return <SidebarSheet />;
  if (isOpen) return null;
  return (
    <IconButton label={t("sidebar.open")} onClick={toggle}>
      <PanelLeftIcon />
    </IconButton>
  );
}

function SidebarSheet() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <IconButton label={t("sidebar.open")} onClick={() => setOpen(true)}>
        <MenuIcon />
      </IconButton>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" showCloseButton={false} className="bg-background">
          <SheetTitle className="sr-only">{t("sidebar.title")}</SheetTitle>
          <Sidebar
            onLeave={close}
            action={
              <IconButton label={t("app.close")} onClick={close}>
                <XIcon />
              </IconButton>
            }
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
