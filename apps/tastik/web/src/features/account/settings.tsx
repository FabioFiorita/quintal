import {
  useSession,
  useSignOut,
  useSignOutEverywhere,
  useSubscription,
  useSubscriptionManagement,
} from "@tastik/client";
import { calendarDays } from "@tastik/i18n";
import { siteLegalLinks, siteOrigin, supportMail } from "@tastik/i18n/site";
import { subscriptionSummary } from "@quintal/subscriptions/client";
import { Link, useNavigate } from "@tanstack/react-router";
import { useId, type ReactNode } from "react";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import {
  BotIcon,
  CreditCardIcon,
  LogOutIcon,
  MailIcon,
  SparklesIcon,
  ShieldCheckIcon,
  Trash2Icon,
  UserIcon,
} from "../../ui/icons.ts";
import { SettingsGroup, SettingsRow, SettingsSection } from "../../ui/settings.tsx";
import { useIntegrations } from "../../integrations/index.tsx";
import { useAiChoice } from "@quintal/ai/client";
import { Switch } from "@quintal/ui/shadcn/switch";
import { Button } from "@quintal/ui/web";
import { buttonVariants } from "@quintal/ui/shadcn/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@quintal/ui/shadcn/tabs";
import { AppUpdateSettings } from "../app-update/row.tsx";
import { ConnectAssistant } from "../assistants/connect-assistant.tsx";
import { ConnectedAssistants } from "../assistants/connected-assistants.tsx";
import { accountSections, type AccountSection } from "../workspace/dialogs.ts";
import { DeleteAccount } from "./delete-account.tsx";
import { DisplayName } from "./display-name.tsx";
import { LeaveFailure, useLeave } from "./leave.tsx";
import { ManageSubscription } from "./manage-subscription.tsx";
import { SignInMethods } from "./sign-in-methods.tsx";
import { TwoStepSignIn } from "./two-step.tsx";

const sectionIcons = {
  profile: UserIcon,
  security: ShieldCheckIcon,
  assistants: BotIcon,
  subscription: CreditCardIcon,
} satisfies Record<AccountSection, unknown>;

const sectionLabels = {
  profile: "account.profile",
  security: "account.security",
  assistants: "account.assistants",
  subscription: "account.subscription",
} as const satisfies Record<AccountSection, string>;

export function AccountSettings({
  section,
  onSectionChange,
  orientation,
  className,
  children,
}: {
  section: AccountSection;
  onSectionChange: (section: AccountSection) => void;
  orientation: "vertical" | "horizontal";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tabs
      value={section}
      onValueChange={(value) => {
        const next = accountSections.find((entry) => entry === value);
        if (next !== undefined) onSectionChange(next);
      }}
      orientation={orientation}
      className={className}
    >
      {children}
    </Tabs>
  );
}

export function AccountTabs({ orientation }: { orientation: "vertical" | "horizontal" }) {
  const { t } = useLanguage();
  const vertical = orientation === "vertical";
  return (
    <TabsList
      className={`w-full rounded-none bg-transparent p-0 group-data-horizontal/tabs:h-auto ${
        vertical ? "items-stretch gap-1" : "flex gap-0.5 border-b pb-2 md:gap-1"
      }`}
    >
      {accountSections.map((section) => {
        const Icon = sectionIcons[section];
        return (
          <TabsTrigger
            key={section}
            value={section}
            className={`rounded-md text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground data-[selected]:bg-sidebar-accent data-[selected]:text-sidebar-accent-foreground dark:text-muted-foreground dark:data-[selected]:border-transparent dark:data-[selected]:bg-sidebar-accent ${
              vertical
                ? "h-9 justify-start gap-2.5 px-2.5"
                : "h-auto min-w-0 flex-auto flex-col gap-1 px-1 py-2 text-xs md:flex-row md:gap-2 md:px-2 md:text-sm"
            }`}
          >
            <Icon aria-hidden="true" />
            <span className="max-w-full truncate">{t(sectionLabels[section])}</span>
          </TabsTrigger>
        );
      })}
    </TabsList>
  );
}

export function AccountPanels() {
  const { t } = useLanguage();
  return (
    <>
      <TabsContent value="profile" className="grid content-start gap-7">
        <ProfilePanel />
      </TabsContent>
      <TabsContent value="security" className="grid content-start gap-7">
        <SecurityPanel />
      </TabsContent>
      <TabsContent value="assistants" className="grid content-start gap-7">
        <SettingsSection title={t("assistants.title")}>
          <ConnectedAssistants />
        </SettingsSection>
        <ConnectAssistant />
      </TabsContent>
      <TabsContent value="subscription" className="grid content-start gap-7">
        <SubscriptionPanel />
      </TabsContent>
    </>
  );
}

export function AccountFooter({
  layout,
  className,
}: {
  layout: "sidebar" | "below";
  className?: string;
}) {
  const { t } = useLanguage();
  const signOut = useSignOut();
  const navigate = useNavigate();
  const sidebar = layout === "sidebar";
  return (
    <div className={`grid justify-items-start gap-1 ${className ?? ""}`}>
      <Button
        variant="ghost"
        type="button"
        className={`rounded-md text-muted-foreground ${
          sidebar
            ? "w-full justify-start gap-2.5 px-2.5 hover:bg-sidebar-accent/60"
            : "-ml-2.5 px-2.5"
        }`}
        loading={signOut.isPending}
        onClick={() =>
          signOut.mutate(undefined, { onSettled: () => void navigate({ to: "/welcome" }) })
        }
      >
        <LogOutIcon aria-hidden="true" />
        {t("app.signOut")}
      </Button>
      <LegalLinks className={sidebar ? "flex-col px-2.5" : undefined} />
    </div>
  );
}

function LegalLinks({ className }: { className?: string }) {
  const { t, locale } = useLanguage();
  return (
    <nav aria-label={t("account.legal")} className={`flex flex-wrap gap-x-4 ${className ?? ""}`}>
      {siteLegalLinks(locale).map(({ label, path }) => (
        <a
          key={path}
          className="inline-flex min-h-8 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          href={new URL(path, siteOrigin).href}
          target="_blank"
          rel="noreferrer"
        >
          {t(label)}
        </a>
      ))}
      <a
        className="inline-flex min-h-8 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        href={supportMail}
      >
        {t("nav.support")}
      </a>
    </nav>
  );
}

function ProfilePanel() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const email = useSession().data?.account.email ?? "";

  return (
    <>
      <SettingsGroup>
        <SettingsRow icon={<MailIcon />} title={email} />
        <DisplayName />
      </SettingsGroup>
      <AiFeatures />
      <AppUpdateSettings />
      <SettingsSection title={t("account.danger")} danger>
        <DeleteAccount
          triggerVariant="destructive"
          afterLeaving={() => navigate({ to: "/welcome", replace: true })}
          row={(trigger) => (
            <SettingsRow
              icon={<Trash2Icon />}
              title={t("account.everything")}
              description={t("account.deleteDetail")}
              action={trigger}
            />
          )}
        />
      </SettingsSection>
    </>
  );
}

function SecurityPanel() {
  const { t } = useLanguage();
  const email = useSession().data?.account.email ?? "";
  const signOutEverywhere = useSignOutEverywhere();
  const navigate = useNavigate();
  const { leave, failed } = useLeave(() => navigate({ to: "/welcome", replace: true }));
  return (
    <>
      <SettingsGroup>
        <TwoStepSignIn />
        <SettingsRow
          icon={<LogOutIcon />}
          title={t("account.devices")}
          description={t("account.signOutEverywhereDetail")}
          action={
            <Confirm
              trigger={t("signOutEverywhere.action")}
              triggerVariant="outline"
              title={t("signOutEverywhere.confirm")}
              description={t("signOutEverywhere.detail", { email })}
              confirm={t("signOutEverywhere.action")}
              cancel={t("list.cancel")}
              onConfirm={() => leave(() => signOutEverywhere.mutateAsync())}
            />
          }
        />
      </SettingsGroup>
      <SignInMethods />
      <LeaveFailure failed={failed} />
    </>
  );
}

function SubscriptionPanel() {
  const { t, locale } = useLanguage();
  const management = useSubscriptionManagement().data;
  const { active, plan, status } = subscriptionSummary({
    subscription: useSubscription().data,
    management,
    words: {
      plans: { yearly: t("subscription.yearly"), monthly: t("subscription.monthly") },
      renews: (date) => t("subscription.renews", { date }),
      trialEnds: (date) => t("subscription.trialEnds", { date }),
      ends: (date) => t("subscription.ends", { date }),
      forGood: t("subscription.forGood"),
      none: t("account.notSubscribed"),
    },
    writeDate: calendarDays(locale),
  });
  const manageUrl = management?.url ?? null;
  if (active === undefined) return null;
  let row: ReactNode;
  if (!active) {
    row = (
      <SettingsRow
        icon={<CreditCardIcon />}
        title={status}
        action={
          <Link to="/subscribe" className={buttonVariants({ variant: "outline" })}>
            {t("paywall.subscribe")}
          </Link>
        }
      />
    );
  } else {
    row = (
      <SettingsRow
        icon={<CreditCardIcon />}
        title={plan ?? status ?? t("account.subscribed")}
        description={plan && status ? status : undefined}
        action={
          manageUrl === null ? undefined : (
            <ManageSubscription url={manageUrl} label={t("account.manage")} />
          )
        }
      />
    );
  }
  return <SettingsGroup>{row}</SettingsGroup>;
}

function AiFeatures() {
  const { t } = useLanguage();
  const { aiChoice } = useIntegrations();
  const choice = useAiChoice(aiChoice);
  const switchId = useId();
  if (choice === undefined) return null;
  return (
    <SettingsGroup>
      <SettingsRow
        icon={<SparklesIcon />}
        title={<label htmlFor={switchId}>{t("account.aiFeatures")}</label>}
        description={t("account.aiFeaturesDetail")}
        action={
          <Switch
            id={switchId}
            checked={choice.enabled}
            onCheckedChange={(enabled) => void aiChoice.setEnabled(enabled)}
          />
        }
      />
    </SettingsGroup>
  );
}
