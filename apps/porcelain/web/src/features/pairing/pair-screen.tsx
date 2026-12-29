import { desktop } from "@/desktop.ts";
import { useDesktopConnection } from "@/features/this-computer/queries.ts";
import { useLanguage } from "@/language.tsx";
import { AccountUnreachable } from "./desktop-ways.tsx";
import { Lonely } from "./lonely.tsx";
import { PairForm } from "./pair-form.tsx";

export function PairScreen({ linkRefused }: { linkRefused: boolean }) {
  const { t } = useLanguage();
  const connection = useDesktopConnection(desktop);
  if (desktop && !connection) {
    return <div aria-busy="true" className="min-h-dvh bg-background" />;
  }
  if (desktop && connection?.using === "account") return <AccountUnreachable desktop={desktop} />;
  return (
    <Lonely title={t("pair.title")} body={t(desktop ? "pair.signIn" : "pair.body")}>
      <PairForm linkRefused={linkRefused} />
    </Lonely>
  );
}
