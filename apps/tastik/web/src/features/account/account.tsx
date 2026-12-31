import { webAccount } from "@quintal/auth/web";
import { AppUpdateSettings } from "@quintal/desktop/web";
import { renewalAfterDeleting } from "@quintal/subscriptions/client";
import { SettingsSection } from "@quintal/ui/web";
import { tastik, useSubscriptionManagement } from "@tastik/client";
import { onSite, supportMail } from "@tastik/i18n/site";
import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { useLanguage } from "../../language.tsx";
import { BotIcon, CreditCardIcon } from "../../ui/icons.ts";
import { ConnectAssistant } from "../assistants/connect-assistant.tsx";
import { ConnectedAssistants } from "../assistants/connected-assistants.tsx";
import { useAddSocial } from "../sign-in/social.ts";
import type { OwnAccountSection } from "../workspace/dialogs.ts";
import { AiFeatures } from "./ai-features.tsx";
import { ManageSubscription, SubscriptionPanel } from "./subscription.tsx";

export const {
  AccountDialog,
  AccountMenu,
  AccountOnPage,
  AccountRow,
  DisplayNameForm,
  UpdateRequiredScreen,
} = webAccount<OwnAccountSection>({
  account: tastik,
  useLeave: () => {
    const navigate = useNavigate();
    return () => navigate({ to: "/welcome", replace: true, ignoreBlocker: true });
  },
  useDeleteAside: () => {
    const { t } = useLanguage();
    const renewal = renewalAfterDeleting(t, useSubscriptionManagement().data);
    return renewal ? (
      <div className="grid justify-items-start gap-2">
        <p className="font-medium">{renewal.warning}</p>
        {renewal.manageUrl ? <ManageSubscription url={renewal.manageUrl} /> : null}
      </div>
    ) : null;
  },
  useAccountApp: () => {
    const { t, locale } = useLanguage();
    const { appUpdates } = useRouteContext({ from: "__root__" });
    return {
      addSocial: useAddSocial(),
      nameDetail: t("displayName.detail"),
      links: {
        privacy: onSite(locale, "privacy"),
        terms: onSite(locale, "terms"),
        support: supportMail,
      },
      profile: (
        <>
          <AiFeatures />
          {appUpdates ? <AppUpdateSettings updates={appUpdates} /> : null}
        </>
      ),
      sections: [
        {
          id: "assistants",
          label: t("account.assistants"),
          icon: <BotIcon aria-hidden="true" />,
          panel: (
            <>
              <SettingsSection title={t("assistants.title")}>
                <ConnectedAssistants />
              </SettingsSection>
              <ConnectAssistant />
            </>
          ),
        },
        {
          id: "subscription",
          label: t("account.subscription"),
          icon: <CreditCardIcon aria-hidden="true" />,
          panel: <SubscriptionPanel />,
        },
      ],
    };
  },
});
