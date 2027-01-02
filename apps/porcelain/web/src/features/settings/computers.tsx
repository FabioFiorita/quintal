import {
  linkComputerCommand,
  useComputers,
  useMachine,
  useRemoveComputer,
} from "@porcelain/client";
import type { Computer, MachineStatus } from "@porcelain/contracts";
import { Confirm, SettingsBlock, SettingsRow, SettingsSection } from "@quintal/ui/web";
import { thisComputer } from "@/desktop.ts";
import { Problem } from "@/features/account/problem.tsx";
import { Loaded } from "@/features/loaded.tsx";
import { ThisComputer } from "@/features/this-computer/this-computer.tsx";
import { useLanguage } from "@/language.tsx";
import { CommandLine } from "@/ui/copy-button.tsx";
import { MonitorIcon } from "@/ui/icons.ts";
import { StatusDot } from "@/ui/status-dot.tsx";

export function Computers() {
  const { t } = useLanguage();
  const remove = useRemoveComputer();
  return (
    <>
      {thisComputer ? <ThisComputer computer={thisComputer} /> : null}
      <SettingsSection title={t("account.computers")} note={t("settings.computers.body")}>
        <Loaded query={useComputers()}>
          {(computers) => (
            <>
              {computers.map((computer) => (
                <ComputerRow
                  key={computer.id}
                  computer={computer}
                  onRemove={() => remove.mutateAsync(computer.id).catch(() => undefined)}
                />
              ))}
              <SettingsBlock>
                {remove.error ? <Problem error={remove.error} /> : null}
                <p className="text-sm text-pretty text-muted-foreground">
                  {t(computers.length > 0 ? "account.link.lead" : "account.computers.how")}
                </p>
                <div className="w-full">
                  <CommandLine
                    text={linkComputerCommand}
                    copy={t("send.copy")}
                    copied={t("send.copied")}
                  />
                </div>
                <p className="text-sm text-pretty text-muted-foreground">
                  {t("account.link.needs")}
                </p>
              </SettingsBlock>
            </>
          )}
        </Loaded>
      </SettingsSection>
    </>
  );
}

function ComputerRow({
  computer: { id, name, online },
  onRemove,
}: {
  computer: Computer;
  onRemove: () => Promise<unknown>;
}) {
  const { t } = useLanguage();
  return (
    <SettingsRow
      icon={<MonitorIcon />}
      title={name}
      description={
        <>
          <span className="flex items-center gap-2">
            <StatusDot tone={online ? "good" : "quiet"} />
            {t(online ? "account.online" : "account.offline")}
          </span>
          {online ? <Tools computerId={id} /> : null}
        </>
      }
      action={
        <Confirm
          trigger={t("account.remove")}
          triggerLabel={t("account.removeNamed", { name })}
          triggerVariant="outline"
          title={t("account.remove.title", { name })}
          description={t("account.remove.body")}
          confirm={t("account.remove")}
          cancel={t("app.cancel")}
          onConfirm={onRemove}
        />
      }
    />
  );
}

function Tools({ computerId }: { computerId: string }) {
  const { data: machine } = useMachine(computerId);
  if (!machine) return null;
  const { claude, codex } = machine.tools;
  return (
    <ul>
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
