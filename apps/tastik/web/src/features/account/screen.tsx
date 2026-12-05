import { useLanguage } from "../../language.tsx";
import { WorkspacePage } from "../workspace/page.tsx";
import { AccountSettings } from "./settings.tsx";

export function AccountScreen() {
  const { t } = useLanguage();
  return (
    <WorkspacePage title={t("account.title")}>
      <div className="mx-auto grid w-full max-w-2xl px-4 py-6 sm:py-8">
        <AccountSettings />
      </div>
    </WorkspacePage>
  );
}
