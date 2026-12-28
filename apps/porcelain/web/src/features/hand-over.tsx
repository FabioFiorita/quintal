import { useLanguage } from "@/language.tsx";
import { CommandLine } from "@/ui/copy-button.tsx";
import { reviewCommand } from "./pairing/link-command.ts";

export function HandOver() {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-3 text-left">
      <p className="text-muted-foreground">{t("home.none.body")}</p>
      <CommandLine text={reviewCommand} copy={t("send.copy")} copied={t("send.copied")} />
      <p className="text-muted-foreground">{t("pair.run.where")}</p>
    </div>
  );
}
