import { readLink } from "@porcelain/contracts/rules";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Button, ErrorState, Scanner, Text, useCamera } from "../../ui/index.ts";
import { ConnectProblem, useConnectMachine } from "./use-connect-machine.tsx";

export function ScanScreen() {
  const { t } = useLanguage();
  const camera = useCamera();
  const connect = useConnectMachine();
  const [last, setLast] = useState("");
  if (!camera.allowed) {
    return (
      <ErrorState
        title={t("phone.scan.allow.title")}
        detail={t("phone.scan.allow.body")}
        action={{
          label: t(camera.canAsk ? "phone.scan.allow" : "phone.scan.settings"),
          onPress: camera.ask,
        }}
      />
    );
  }
  const { address } = readLink(last);
  const read = (code: string) => {
    if (code === last || connect.isPending) return;
    setLast(code);
    const found = readLink(code);
    if (found.address) connect.mutate({ address: found.address, token: found.token });
  };
  return (
    <Scanner label={t("phone.scan")} onCode={read}>
      {last !== "" && !address ? (
        <Text variant="error">{t("phone.scan.other")}</Text>
      ) : connect.isError ? (
        <ConnectProblem error={connect.error} />
      ) : (
        <Text center live>
          {t(connect.isPending ? "phone.loading" : "phone.scan.aim")}
        </Text>
      )}
      {connect.isError ? (
        <Button
          kind="secondary"
          label={t("app.retry")}
          onPress={() => {
            setLast("");
            connect.reset();
          }}
        />
      ) : null}
    </Scanner>
  );
}
