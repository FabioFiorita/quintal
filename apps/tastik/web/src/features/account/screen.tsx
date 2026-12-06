import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { WorkspacePage } from "../workspace/page.tsx";
import type { AccountSection } from "../workspace/dialogs.ts";
import { AccountFooter, AccountPanels, AccountSettings, AccountTabs } from "./settings.tsx";

export function AccountScreen() {
  const { t } = useLanguage();
  const [section, setSection] = useState<AccountSection>("profile");
  return (
    <WorkspacePage title={t("account.title")}>
      <AccountSettings
        section={section}
        onSectionChange={setSection}
        orientation="horizontal"
        className="mx-auto w-full max-w-2xl gap-6 px-4 py-6 sm:py-8"
      >
        <AccountTabs orientation="horizontal" />
        <div className="grid content-start gap-7">
          <AccountPanels />
          <AccountFooter layout="below" className="border-t pt-3" />
        </div>
      </AccountSettings>
    </WorkspacePage>
  );
}
