import {
  linkComputerCommand,
  useComputers,
  useMachine,
  useRemoveComputer,
} from "@porcelain/client";
import type { Computer, MachineStatus } from "@porcelain/contracts";
import { useState } from "react";
import { Problem } from "@/features/account/problem.tsx";
import { Ask } from "@/features/ask.tsx";
import { Loaded } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button, IconButton } from "@/ui/button.tsx";
import { CommandLine } from "@/ui/copy-button.tsx";
import { TrashIcon } from "@/ui/icons.ts";
import { StatusDot } from "@/ui/status-dot.tsx";
import { Panel, Section } from "./section.tsx";

export function Computers() {
  const { t } = useLanguage();
  return (
    <Section title="account.computers" body="settings.computers.body">
      <Loaded query={useComputers()}>
        {(computers) => (
          <>
            {computers.length > 0 ? (
              <Panel>
                {computers.map((computer) => (
                  <Row key={computer.id} computer={computer} />
                ))}
              </Panel>
            ) : null}
            <p className="text-pretty text-muted-foreground">
              {t(computers.length > 0 ? "account.link.lead" : "account.computers.how")}
            </p>
            <CommandLine
              text={linkComputerCommand}
              copy={t("send.copy")}
              copied={t("send.copied")}
            />
            <p className="text-pretty text-muted-foreground">{t("pair.run.where")}</p>
          </>
        )}
      </Loaded>
    </Section>
  );
}

function Row({ computer: { id, name, online } }: { computer: Computer }) {
  const { t } = useLanguage();
  const [removing, setRemoving] = useState(false);
  const remove = useRemoveComputer();
  return (
    <div className="flex items-start gap-3 py-2.5 pr-2.5 pl-4">
      <div className="min-w-0 flex-1">
        <h3 className="font-sans font-medium wrap-anywhere">{name}</h3>
        <p className="flex items-center gap-2 text-muted-foreground">
          <StatusDot tone={online ? "good" : "quiet"} />
          {t(online ? "account.online" : "account.offline")}
        </p>
        {online ? <Tools computerId={id} /> : null}
      </div>
      <IconButton label={t("account.removeNamed", { name })} onClick={() => setRemoving(true)}>
        <TrashIcon />
      </IconButton>
      <Ask
        open={removing}
        onOpenChange={setRemoving}
        title={t("account.remove.title", { name })}
        body={t("account.remove.body")}
        problem={remove.error ? <Problem error={remove.error} /> : null}
      >
        <Button
          variant="destructive"
          loading={remove.isPending}
          onClick={() => remove.mutate(id, { onSuccess: () => setRemoving(false) })}
        >
          {t("account.remove")}
        </Button>
      </Ask>
    </div>
  );
}

function Tools({ computerId }: { computerId: string }) {
  const { data: machine } = useMachine(computerId);
  if (!machine) return null;
  const { claude, codex } = machine.tools;
  return (
    <ul className="mt-1 text-muted-foreground">
      <Tool name="Claude Code" tool={claude} />
      <Tool name="Codex" tool={codex} />
    </ul>
  );
}

function Tool({
  name,
  tool: { version, signedIn },
}: {
  name: string;
  tool: MachineStatus["tools"]["claude"];
}) {
  const { t } = useLanguage();
  const state = signedIn ? "settings.tool.ready" : "settings.tool.signedOut";
  return (
    <li>
      {name}: {t(version === null ? "settings.tool.missing" : state)}
    </li>
  );
}
