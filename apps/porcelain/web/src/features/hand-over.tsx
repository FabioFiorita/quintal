import { linkComputerCommand, reviewCommand, useComputers } from "@porcelain/client";
import { useLanguage } from "@/language.tsx";
import { CommandLine } from "@/ui/copy-button.tsx";

export function HandOver() {
  const { t } = useLanguage();
  const linksFirst = useComputers().data?.length === 0;
  return (
    <div className="flex flex-col gap-3 text-left">
      <p className="text-muted-foreground">
        {t(linksFirst ? "account.computers.how" : "home.none.body")}
      </p>
      <CommandLine
        text={linksFirst ? linkComputerCommand : reviewCommand}
        copy={t("send.copy")}
        copied={t("send.copied")}
      />
      <p className="text-muted-foreground">{t("pair.run.where")}</p>
    </div>
  );
}
