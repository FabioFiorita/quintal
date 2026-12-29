import { useLanguage } from "../../language.ts";
import { forgetMachine } from "../../machine.ts";
import { Button, ErrorState, useAskFirst } from "../../ui/index.ts";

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
    <ErrorState
      title={t("failure.notConnected")}
      detail={t("pair.refused")}
      action={{ label: t("phone.forgotten"), onPress: () => void forgetMachine() }}
    />
  );
}
