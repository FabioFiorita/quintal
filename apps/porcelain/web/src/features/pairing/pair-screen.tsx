import { useLocation } from "@tanstack/react-router";
import { desktop } from "@/desktop.ts";
import { SampleWay, ToSample } from "@/features/sample/sample-link.tsx";
import { useIntroduced } from "@/features/sample/introduced.ts";
import { useDesktopConnection } from "@/features/this-computer/queries.ts";
import { useLanguage } from "@/language.tsx";
import { AccountUnreachable } from "./desktop-ways.tsx";
import { Lonely } from "./lonely.tsx";
import { PairForm } from "./pair-form.tsx";

export function PairScreen({ linkRefused }: { linkRefused: boolean }) {
  const { t } = useLanguage();
  const [introduced] = useIntroduced();
  const { pathname } = useLocation();
  const connection = useDesktopConnection(desktop);
  if (desktop && !connection) {
    return <div aria-busy="true" className="min-h-dvh bg-background" />;
  }
  if (desktop && connection?.using === "account") return <AccountUnreachable desktop={desktop} />;
  if (pathname === "/" && introduced === "no" && !linkRefused) return <ToSample />;
  return (
    <Lonely title={t("pair.title")} body={t(desktop ? "pair.signIn" : "pair.body")}>
      <PairForm linkRefused={linkRefused} />
      <div className="mt-6 border-t pt-6">
        <SampleWay />
      </div>
    </Lonely>
  );
}
