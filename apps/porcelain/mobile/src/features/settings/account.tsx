import {
  accountFailureWord,
  useSession,
  useSignOut,
  useSignOutOtherDevices,
} from "@porcelain/client";
import { useLanguage } from "../../language.ts";
import { ActionRow, InfoRow, Rows, Text, useAskFirst } from "../../ui/index.ts";

export function Account() {
  const { t } = useLanguage();
  const ask = useAskFirst();
  const email = useSession().data?.account.email;
  const signOut = useSignOut();
  const signOutOthers = useSignOutOtherDevices();
  const problem = signOut.error ?? signOutOthers.error;
  return (
    <>
      <Rows title={t("settings.account")}>
        {email ? <InfoRow label={t("account.signedInAs", { email })} /> : null}
        <ActionRow
          label={t("devices.signOutOthers")}
          loading={signOutOthers.isPending}
          onPress={() =>
            ask(t("devices.signOutOthersConfirm"), t("account.signOutOthers.body"), {
              label: t("devices.signOut"),
              onPress: () => signOutOthers.mutate(),
            })
          }
        />
        <ActionRow
          label={t("account.signOut")}
          loading={signOut.isPending}
          onPress={() => signOut.mutate()}
        />
      </Rows>
      {problem ? <Text variant="error">{t(accountFailureWord(problem))}</Text> : null}
    </>
  );
}
