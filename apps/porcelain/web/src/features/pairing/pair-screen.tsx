import { useLocation } from "@tanstack/react-router";
import { SampleLink, ToSample } from "@/features/sample/sample-link.tsx";
import { useIntroduced } from "@/features/welcome/introduced.ts";
import { useLanguage } from "@/language.tsx";
import { Lonely } from "./lonely.tsx";
import { PairForm } from "./pair-form.tsx";

export function PairScreen({ linkRefused }: { linkRefused: boolean }) {
  const { t } = useLanguage();
  const [introduced] = useIntroduced();
  const { pathname } = useLocation();
  if (pathname === "/" && introduced === "no" && !linkRefused) return <ToSample />;
  return (
    <Lonely title={t("pair.title")} body={t("pair.body")}>
      <PairForm linkRefused={linkRefused} />
      <p className="mt-6 border-t pt-4 text-muted-foreground">
        {t("pair.new")}{" "}
        <SampleLink className="font-medium text-foreground underline underline-offset-4" />
      </p>
    </Lonely>
  );
}
