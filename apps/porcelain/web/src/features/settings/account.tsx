import { useSession, useSignOut, useSignOutOtherDevices } from "@porcelain/client";
import { useState } from "react";
import { Problem } from "@/features/account/problem.tsx";
import { Ask } from "@/features/ask.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Section } from "./section.tsx";

export function Account() {
  const { t } = useLanguage();
  const email = useSession().data?.account.email ?? "";
  const [asking, setAsking] = useState(false);
  const signOut = useSignOut();
  const signOutOthers = useSignOutOtherDevices();
  return (
    <Section title="settings.account" body="settings.account.body">
      <p className="wrap-anywhere">{t("account.signedInAs", { email })}</p>
      {signOut.error ? <Problem error={signOut.error} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button loading={signOut.isPending} onClick={() => signOut.mutate()}>
          {t("account.signOut")}
        </Button>
        <Button variant="ghost" onClick={() => setAsking(true)}>
          {t("devices.signOutOthers")}
        </Button>
      </div>
      <Ask
        open={asking}
        onOpenChange={setAsking}
        title={t("devices.signOutOthersConfirm")}
        body={t("devices.signOutOthersDetail")}
        problem={signOutOthers.error ? <Problem error={signOutOthers.error} /> : null}
      >
        <Button
          variant="default"
          loading={signOutOthers.isPending}
          onClick={() => signOutOthers.mutate(undefined, { onSuccess: () => setAsking(false) })}
        >
          {t("devices.signOut")}
        </Button>
      </Ask>
    </Section>
  );
}
