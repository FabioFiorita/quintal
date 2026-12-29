import { useLanguage } from "@/language.tsx";
import { Lonely } from "./lonely.tsx";
import { PairForm } from "./pair-form.tsx";

export function PairScreen({ linkRefused }: { linkRefused: boolean }) {
  const { t } = useLanguage();
  return (
    <Lonely title={t("pair.title")} body={t("pair.body")}>
      <PairForm linkRefused={linkRefused} />
    </Lonely>
  );
}
