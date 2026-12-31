import {
  addProjectCommand,
  linkComputerCommand,
  useComputers,
  useProjects,
} from "@porcelain/client";
import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CommandLine } from "@/ui/copy-button.tsx";
import { useProjectInView } from "./sidebar/listed.ts";

export function HandOver({ onLeave }: { onLeave?: (() => void) | undefined }) {
  const { t } = useLanguage();
  const linksFirst = useComputers().data?.length === 0;
  const inView = useProjectInView();
  const projectId = useProjects().data?.length ? inView : undefined;
  if (projectId && !linksFirst) {
    return (
      <div className="flex flex-col items-start gap-3 text-left">
        <p className="text-muted-foreground">{t("home.none.ask")}</p>
        <Button
          variant="default"
          onClick={onLeave}
          render={<Link to="/projects/$projectId/ask" params={{ projectId }} />}
        >
          {t("ask.title")}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 text-left">
      <p className="text-muted-foreground">
        {t(linksFirst ? "account.computers.how" : "home.none.body")}
      </p>
      <CommandLine
        text={linksFirst ? linkComputerCommand : addProjectCommand}
        copy={t("send.copy")}
        copied={t("send.copied")}
      />
      <p className="text-muted-foreground">{t("pair.run.where")}</p>
    </div>
  );
}
