import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import type { AccountSection } from "../workspace/dialogs.ts";
import { WorkspacePage } from "../workspace/page.tsx";
import { AccountOnPage } from "./account.tsx";

const route = getRouteApi("/_signedIn/_workspace/account");

export function AccountScreen() {
  const { t } = useLanguage();
  const [section, setSection] = useState<AccountSection>(route.useSearch().section ?? "profile");
  return (
    <WorkspacePage title={t("account.title")}>
      <AccountOnPage section={section} onSectionChange={setSection} />
    </WorkspacePage>
  );
}
