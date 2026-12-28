import { useMediaQuery } from "@quintal/ui/web";
import { useState } from "react";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { MenuIcon, XIcon } from "@/ui/icons.ts";
import { Sheet, SheetContent, SheetTitle } from "@/ui/sheet.tsx";
import { Sidebar } from "./sidebar.tsx";

export const sidebarFits = "(min-width: 1180px)";

export function SidebarButton() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  if (useMediaQuery(sidebarFits)) return null;
  return (
    <>
      <IconButton label={t("sidebar.open")} onClick={() => setOpen(true)}>
        <MenuIcon />
      </IconButton>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" showCloseButton={false} className="bg-background">
          <SheetTitle className="sr-only">{t("sidebar.title")}</SheetTitle>
          <Sidebar
            onOpenTopic={close}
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
