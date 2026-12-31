import {
  accountFailureWord,
  linkComputerCommand,
  useComputers,
  useMachine,
  useRemoveComputer,
} from "@porcelain/client";
import type { Computer, MachineStatus } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import {
  FormScreen,
  InfoRow,
  LinkRow,
  QuotedCode,
  Rows,
  Text,
  useAskFirst,
} from "../../ui/index.ts";
import { Loaded } from "../loaded.tsx";
import { Note } from "./titled.tsx";

export function ComputersScreen() {
  const { t } = useLanguage();
  const remove = useRemoveComputer();
  return (
    <FormScreen>
      <Loaded query={useComputers()}>
        {(computers) => (
          <>
            {computers.length > 0 ? (
              <Rows>
                {computers.map((computer) => (
                  <ComputerRow
                    key={computer.id}
                    computer={computer}
                    onRemove={() => remove.mutate(computer.id)}
                  />
                ))}
              </Rows>
            ) : (
              <Text variant="section">{t("account.computers.empty")}</Text>
            )}
            {remove.error ? (
              <Text variant="error">{t(accountFailureWord(remove.error))}</Text>
            ) : null}
            <Note text={t(computers.length > 0 ? "account.link.lead" : "account.computers.how")} />
            <QuotedCode code={linkComputerCommand} />
            <Note text={t("pair.run.where")} />
          </>
        )}
      </Loaded>
    </FormScreen>
  );
}

function ComputerRow({
  computer: { id, name, online },
  onRemove,
}: {
  computer: Computer;
  onRemove: () => void;
}) {
  const { t } = useLanguage();
  const ask = useAskFirst();
  return (
    <>
      <LinkRow
        label={name}
        value={t(online ? "account.online" : "account.offline")}
        accessibilityLabel={t("account.removeNamed", { name })}
        onPress={() =>
          ask(t("account.remove.title", { name }), t("account.remove.body"), {
            label: t("account.remove"),
            danger: true,
            onPress: onRemove,
          })
        }
      />
      {online ? <Tools computerId={id} /> : null}
    </>
  );
}

function Tools({ computerId }: { computerId: string }) {
  const { t } = useLanguage();
  const { data: machine } = useMachine(computerId);
  if (!machine) return null;
  const tool = ({ version, signedIn }: MachineStatus["tools"]["claude"]) => {
    if (version === null) return t("settings.tool.missing");
    return t(signedIn ? "settings.tool.ready" : "settings.tool.signedOut");
  };
  return (
    <>
      <InfoRow label="Claude Code" value={tool(machine.tools.claude)} />
      <InfoRow label="Codex" value={tool(machine.tools.codex)} />
    </>
  );
}
