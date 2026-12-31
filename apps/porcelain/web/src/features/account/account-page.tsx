import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { SidebarButton } from "@/features/sidebar/sidebar-button.tsx";
import { useLanguage } from "@/language.tsx";
import { AccountOnPage } from "./account.tsx";
import type { AccountSection } from "./sections.ts";

const route = getRouteApi("/_signedIn/_shell/account");

export function AccountPage() {
  const { t } = useLanguage();
  const [section, setSection] = useState<AccountSection>(route.useSearch().section ?? "profile");
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-13 shrink-0 items-center gap-2 pr-3 pl-4 undocked:pl-3 titlebar-inset:undocked:pl-21">
        <SidebarButton />
        <h1 className="text-base font-semibold">{t("account.title")}</h1>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t">
        <AccountOnPage section={section} onSectionChange={setSection} />
      </main>
    </div>
  );
}
