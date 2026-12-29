import type { DesktopBridge } from "@porcelain/contracts";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useIntroduced } from "@/features/sample/introduced.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { LaptopIcon } from "@/ui/icons.ts";
import { Way } from "@/ui/way.tsx";
import { DesktopPairForm } from "./desktop-pair-form.tsx";
import { Lonely } from "./lonely.tsx";

const RunHere = () => {
  const { t } = useLanguage();
  return (
    <Way
      link={<Link to="/settings" />}
      icon={<LaptopIcon aria-hidden="true" />}
      title={t("local.here.link")}
      body={t("local.here")}
    />
  );
};

export function DesktopWays({ desktop }: { desktop: DesktopBridge }) {
  const { t } = useLanguage();
  const [, setIntroduced] = useIntroduced();
  const [typing, setTyping] = useState(false);
  if (typing) return <DesktopPairForm desktop={desktop} />;
  return (
    <div className="flex flex-col gap-6">
      <Button
        variant="default"
        className="h-9"
        onClick={() => {
          setIntroduced("yes");
          void desktop.openAccount();
        }}
      >
        {t("signIn.submit")}
      </Button>
      <RunHere />
      <Button variant="ghost" className="-ml-3 self-start" onClick={() => setTyping(true)}>
        {t("pair.typed")}
      </Button>
    </div>
  );
}

export function AccountUnreachable({ desktop }: { desktop: DesktopBridge }) {
  const { t } = useLanguage();
  return (
    <Lonely title={t("unreachable.title")} body={t("away.failed")}>
      <div className="flex flex-col gap-6">
        <Button variant="default" className="self-start" onClick={() => void desktop.openAccount()}>
          {t("app.retry")}
        </Button>
        <RunHere />
      </div>
    </Lonely>
  );
}
