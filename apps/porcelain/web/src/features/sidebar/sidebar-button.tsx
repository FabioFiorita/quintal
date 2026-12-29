import { inbox, useTopics } from "@porcelain/client";
import { useState, type ReactNode } from "react";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { MenuIcon, PanelLeftIcon } from "@/ui/icons.ts";
import { Sheet, SheetContent, SheetTitle } from "@/ui/sheet.tsx";
import { useDock, useSidebarFits } from "./dock.ts";
import { Sidebar } from "./sidebar.tsx";

export function SidebarButton() {
  const { isOpen, toggle } = useDock();
  if (!useSidebarFits()) return <SidebarSheet />;
  if (isOpen) return null;
  return (
    <OpenButton onOpen={toggle}>
      <PanelLeftIcon />
    </OpenButton>
  );
}

function OpenButton({ onOpen, children }: { onOpen: () => void; children: ReactNode }) {
  const { t } = useLanguage();
  const waits = inbox(useTopics().data ?? []).needsYou.length > 0;
  const label = t("sidebar.open");
  return (
    <span className="relative shrink-0">
      <IconButton label={waits ? `${label}, ${t("sidebar.needsYou")}` : label} onClick={onOpen}>
        {children}
      </IconButton>
      {waits ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 right-1.5 size-1.5 rounded-full bg-amber"
        />
      ) : null}
    </span>
  );
}

function SidebarSheet() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <OpenButton onOpen={() => setOpen(true)}>
        <MenuIcon />
      </OpenButton>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" showCloseButton={false} className="bg-background">
          <SheetTitle className="sr-only">{t("sidebar.title")}</SheetTitle>
          <Sidebar onLeave={close} />
        </SheetContent>
      </Sheet>
    </>
  );
}
