import { Button, SettingsGroup, SettingsRow, SettingsSection } from "@quintal/ui/web";
import { MailIcon, ShieldCheckIcon, Trash2Icon, UserIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { AccountHooks } from "../client/account-hooks.ts";
import type {
  AccountSection,
  AddSocialSignIn,
  OwnAccountSection,
  WebAccountApp,
} from "./account-app.ts";
import { AccountDialog, AccountOnPage, type AccountSectionChoice } from "./account-dialog.tsx";
import { useWebAccountLanguage } from "./account-language.ts";
import { AccountMenu, AccountRow, type AccountMenuShortcut } from "./account-menu.tsx";
import { DeleteAccount, type DeleteAccountProps } from "./delete-account.tsx";
import { SignedInDevices } from "./devices.tsx";
import { DisplayName, DisplayNameForm, type DisplayNameFormProps } from "./display-name.tsx";
import { SignInMethods } from "./sign-in-methods.tsx";
import { TwoStepSignIn } from "./two-step.tsx";
import { UpdateRequiredScreen, type UpdateRequiredScreenProps } from "./update-required.tsx";

export interface WebAccountOptions<Own extends string> {
  account: AccountHooks;
  useAccountApp: () => WebAccountApp<Own>;
  useLeave: () => () => unknown;
  useDeleteAside?: () => ReactNode;
}

export function webAccount<Own extends string>({
  account,
  useAccountApp,
  useLeave,
  useDeleteAside = () => null,
}: WebAccountOptions<Own>) {
  const useEmail = () => account.useSession().data?.account.email ?? "";

  function useLeaving() {
    const signOut = account.useSignOut();
    const leave = useLeave();
    return {
      signingOut: signOut.isPending,
      onSignOut: () => signOut.mutate(undefined, { onSettled: () => void leave() }),
    };
  }

  function useNaming() {
    return {
      name: account.useSession().data?.account.name ?? "",
      detail: useAccountApp().nameDetail,
      changeName: account.useChangeName(),
    };
  }

  function NameForm(props: DisplayNameFormProps) {
    return <DisplayNameForm {...useNaming()} {...props} />;
  }

  function DeleteView(props: DeleteAccountProps) {
    return (
      <DeleteAccount
        email={useEmail()}
        deleteAccount={account.useDeleteAccount()}
        aside={useDeleteAside()}
        {...props}
      />
    );
  }

  function ProfilePanel({ children }: { children: ReactNode }) {
    const { t } = useWebAccountLanguage();
    const leave = useLeave();
    return (
      <>
        <SettingsGroup>
          <SettingsRow icon={<MailIcon />} title={useEmail()} />
          <DisplayName {...useNaming()} />
        </SettingsGroup>
        {children}
        <SettingsSection title={t("account.danger")} danger>
          <DeleteView
            triggerVariant="destructive"
            afterLeaving={leave}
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

  function TwoStepRow() {
    return (
      <TwoStepSignIn
        email={useEmail()}
        enabled={account.useSession().data?.account.twoFactorEnabled ?? false}
        methods={account.useSignInMethods().data}
        changes={{
          setUp: account.useSetUpTwoFactor(),
          confirm: account.useConfirmTwoFactor(),
          turnOff: account.useTurnOffTwoFactor(),
        }}
        addPassword={account.useRequestPasswordReset()}
      />
    );
  }

  function SecurityPanel({ addSocial }: { addSocial: AddSocialSignIn | undefined }) {
    return (
      <>
        <SettingsGroup>
          <TwoStepRow />
        </SettingsGroup>
        <SignInMethods
          email={useEmail()}
          methods={account.useSignInMethods().data}
          addSocial={addSocial}
          link={account.useAddSignInMethodLink()}
          changePassword={account.useChangePassword()}
          addPassword={account.useRequestPasswordReset()}
        />
        <SignedInDevices
          devices={account.useSignedInDevices()}
          signOutOne={account.useSignOutDevice()}
          signOutOthers={account.useSignOutOtherDevices()}
        />
      </>
    );
  }

  function useAccountTabs() {
    const { t } = useWebAccountLanguage();
    const { links, sections, profile, addSocial } = useAccountApp();
    const all: readonly OwnAccountSection<AccountSection<Own>>[] = [
      {
        id: "profile",
        label: t("account.profile"),
        icon: <UserIcon aria-hidden="true" />,
        panel: <ProfilePanel>{profile}</ProfilePanel>,
      },
      {
        id: "security",
        label: t("account.security"),
        icon: <ShieldCheckIcon aria-hidden="true" />,
        panel: <SecurityPanel addSocial={addSocial} />,
      },
      ...sections,
    ];
    return { links, sections: all, ...useLeaving() };
  }

  function DialogView(
    props: AccountSectionChoice<AccountSection<Own>> & {
      open: boolean;
      onOpenChange: (open: boolean) => void;
    },
  ) {
    return <AccountDialog {...useAccountTabs()} {...props} />;
  }

  function PageView(props: AccountSectionChoice<AccountSection<Own>>) {
    return <AccountOnPage {...useAccountTabs()} {...props} />;
  }

  function MenuView({ onAccount }: { onAccount: () => void }) {
    const session = account.useSession().data;
    const leaving = useLeaving();
    if (!session) return null;
    return <AccountMenu account={session.account} onAccount={onAccount} {...leaving} />;
  }

  function RowView(props: { onAccount: () => void; shortcuts: readonly AccountMenuShortcut[] }) {
    const session = account.useSession().data;
    const leaving = useLeaving();
    if (!session) return null;
    return <AccountRow account={session.account} {...leaving} {...props} />;
  }

  function WayOut() {
    const { t } = useWebAccountLanguage();
    const signOut = account.useSignOut();
    if (!account.useSession().data) return null;
    return (
      <div className="flex flex-wrap justify-center gap-1">
        <Button
          variant="ghost"
          type="button"
          className="text-muted-foreground"
          loading={signOut.isPending}
          onClick={() => signOut.mutate()}
        >
          {t("account.signOut")}
        </Button>
        <DeleteView triggerVariant="ghost" />
      </div>
    );
  }

  function UpdateRequiredView(props: UpdateRequiredScreenProps) {
    return (
      <UpdateRequiredScreen {...props}>
        <WayOut />
      </UpdateRequiredScreen>
    );
  }

  return {
    AccountDialog: DialogView,
    AccountOnPage: PageView,
    AccountMenu: MenuView,
    AccountRow: RowView,
    DeleteAccount: DeleteView,
    DisplayNameForm: NameForm,
    UpdateRequiredScreen: UpdateRequiredView,
  };
}
