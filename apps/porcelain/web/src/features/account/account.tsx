import { porcelain } from "@porcelain/client";
import { onSite, supportEmail } from "@porcelain/i18n/site";
import { webAccount } from "@quintal/auth/web";
import { AppUpdateSettings } from "@quintal/desktop/web";
import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { Computers } from "@/features/settings/computers.tsx";
import { Preferences } from "@/features/settings/preferences.tsx";
import { Projects } from "@/features/settings/projects.tsx";
import { Reviews } from "@/features/settings/reviews.tsx";
import { useLanguage } from "@/language.tsx";
import { FolderIcon, MonitorIcon, PreferencesIcon } from "@/ui/icons.ts";
import type { OwnAccountSection } from "./sections.ts";
import { useAddSocial } from "./social.ts";

export const { AccountDialog, AccountOnPage, AccountRow, UpdateRequiredScreen } =
  webAccount<OwnAccountSection>({
    account: porcelain,
    useLeave: () => {
      const navigate = useNavigate();
      return () => navigate({ to: "/sign-in", replace: true });
    },
    useAccountApp: () => {
      const { t, locale } = useLanguage();
      const { appUpdates } = useRouteContext({ from: "__root__" });
      return {
        addSocial: useAddSocial(),
        profile: appUpdates && <AppUpdateSettings updates={appUpdates} />,
        links: {
          privacy: onSite(locale, "privacy"),
          terms: onSite(locale, "terms"),
          support: `mailto:${supportEmail}`,
        },
        sections: [
          {
            id: "computers",
            label: t("account.computers.short"),
            icon: <MonitorIcon aria-hidden="true" />,
            panel: <Computers />,
          },
          {
            id: "projects",
            label: t("sidebar.projects"),
            icon: <FolderIcon aria-hidden="true" />,
            panel: (
              <>
                <Projects />
                <Reviews />
              </>
            ),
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
