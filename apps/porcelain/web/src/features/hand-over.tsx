import {
  addProjectCommand,
  linkComputerCommand,
  useComputers,
  useMachine,
  useProjects,
  useWithoutReview,
} from "@porcelain/client";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CommandLine } from "@/ui/copy-button.tsx";
import { showWithoutReview, useChosenProject } from "./sidebar/listed.ts";

export function HandOver() {
  const { t } = useLanguage();
  const { data: computers } = useComputers();
  const linksFirst = computers?.length === 0;
  const hasProject = (useProjects().data ?? []).length > 0;
  if (hasProject && !linksFirst) return <AskForOne />;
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

function AskForOne() {
  const { t } = useLanguage();
  const { waiting, missesGitHub } = useWithoutReview(useChosenProject().chosen?.id);
  if (waiting.length === 0) {
    return (
      <p className="text-left text-muted-foreground">
        {t(missesGitHub ? "ask.noGitHub" : "ask.empty.body")}
      </p>
    );
  }
  return (
    <div className="flex flex-col items-start gap-3 text-left">
      <p className="text-muted-foreground">{t("home.none.ask")}</p>
      <Button variant="default" onClick={() => showWithoutReview()}>
        {t("ask.title")}
      </Button>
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
