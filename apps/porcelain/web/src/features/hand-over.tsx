import {
  addProjectCommand,
  linkComputerCommand,
  useComputers,
  useMachine,
  useProjects,
} from "@porcelain/client";
import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CommandLine } from "@/ui/copy-button.tsx";
import { useProjectInView } from "./sidebar/listed.ts";

export function HandOver({ onLeave }: { onLeave?: (() => void) | undefined }) {
  const { t } = useLanguage();
  const { data: computers } = useComputers();
  const linksFirst = computers?.length === 0;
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
      {linksFirst ? <FromTheRepository command={linkComputerCommand} /> : null}
      {computers?.[0] ? <AddProject computerId={computers[0].id} /> : null}
    </div>
  );
}

function AddProject({ computerId }: { computerId: string }) {
  const { data: machine, isPending } = useMachine(computerId);
  if (isPending) return null;
  const command = addProjectCommand(machine?.command);
  return machine?.command ? <Copied command={command} /> : <FromTheRepository command={command} />;
}

function FromTheRepository({ command }: { command: string }) {
  const { t } = useLanguage();
  return (
    <>
      <Copied command={command} />
      <p className="text-muted-foreground">{t("pair.run.where")}</p>
    </>
  );
}

function Copied({ command }: { command: string }) {
  const { t } = useLanguage();
  return <CommandLine text={command} copy={t("send.copy")} copied={t("send.copied")} />;
}
