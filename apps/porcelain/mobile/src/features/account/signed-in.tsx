import {
  accountFailureWord,
  useComputers,
  useSession,
  useSignOut,
} from "@porcelain/client/account";
import { useRouter } from "expo-router";
import { useConnection } from "../../kept.ts";
import { useLanguage } from "../../language.ts";
import { Button, Text } from "../../ui/index.ts";
import { Computers } from "./computers.tsx";

export function SignedIn() {
  const { t } = useLanguage();
  const router = useRouter();
  const connection = useConnection();
  const { data: computers = [] } = useComputers();
  const others = computers.filter(
    ({ id }) => !(connection && "computerId" in connection && connection.computerId === id),
  );
  return (
    <>
      {others.length > 0 ? (
        <Computers
          title={t("account.computers")}
          computers={others}
          onOpened={() => router.dismissTo("/")}
        />
      ) : null}
      <SignOut />
    </>
  );
}

export function SignOut() {
  const { t } = useLanguage();
  const { data: session } = useSession();
  const signOut = useSignOut();
  return (
    <>
      {session ? (
        <Text variant="quiet" center>
          {t("account.signedInAs", { email: session.account.email })}
        </Text>
      ) : null}
      <Button
        kind="secondary"
        label={t("account.signOut")}
        loading={signOut.isPending}
        onPress={() => signOut.mutate()}
      />
      {signOut.error ? <Text variant="error">{t(accountFailureWord(signOut.error))}</Text> : null}
    </>
  );
}
