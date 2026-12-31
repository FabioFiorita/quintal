import { porcelain } from "@porcelain/client";
import { supportEmail } from "@porcelain/i18n/site";
import { webAccount } from "@quintal/auth/web";
import { useNavigate } from "@tanstack/react-router";
import { Computers } from "@/features/settings/computers.tsx";
import { Preferences } from "@/features/settings/preferences.tsx";
import { Reviews } from "@/features/settings/reviews.tsx";
import { useLanguage } from "@/language.tsx";
import { FileDiffIcon, MonitorIcon, PreferencesIcon } from "@/ui/icons.ts";
import type { OwnAccountSection } from "./sections.ts";

export const { AccountDialog, AccountOnPage, AccountRow } = webAccount<OwnAccountSection>({
  account: porcelain,
  useLeave: () => {
    const navigate = useNavigate();
    return () => navigate({ to: "/sign-in", replace: true });
  },
  useAccountApp: () => {
    const { t } = useLanguage();
    return {
      links: { support: `mailto:${supportEmail}` },
      sections: [
        {
          id: "computers",
          label: t("account.computers.short"),
          icon: <MonitorIcon aria-hidden="true" />,
          panel: <Computers />,
        },
        {
          id: "reviews",
          label: t("sidebar.title"),
          icon: <FileDiffIcon aria-hidden="true" />,
          panel: <Reviews />,
        },
        {
          id: "preferences",
          label: t("settings.preferences"),
          icon: <PreferencesIcon aria-hidden="true" />,
          panel: <Preferences />,
        },
      ],
    };
  },
});
