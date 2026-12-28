import { useLanguage } from "../../language.ts";
import { forgetMachine } from "../../machine.ts";
import { Button, Quiet, useAskFirst } from "../../ui/index.ts";

export function ForgetLink() {
  const { t } = useLanguage();
  const ask = useAskFirst();
  return (
    <Button
      kind="secondary"
      label={t("device.disconnect")}
      onPress={() =>
        ask(t("device.disconnect.title"), t("device.disconnect.body"), {
          label: t("disconnect.confirm"),
          danger: true,
          onPress: () => void forgetMachine(),
        })
      }
    />
  );
}

export function ConnectAgain() {
  const { t } = useLanguage();
  return (
    <Quiet title={t("failure.notConnected")} body={t("pair.refused")}>
      <Button label={t("phone.forgotten")} onPress={() => void forgetMachine()} />
    </Quiet>
  );
}
