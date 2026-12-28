import { readLink } from "@porcelain/contracts/rules";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Button, Note, Quiet, Scanner, useCamera, Words } from "../../ui/index.ts";
import { ConnectProblem, useConnectMachine } from "./use-connect-machine.tsx";

export function ScanScreen() {
  const { t } = useLanguage();
  const camera = useCamera();
  const connect = useConnectMachine();
  const [last, setLast] = useState("");
  if (!camera.allowed) {
    return (
      <Quiet title={t("phone.scan.allow.title")} body={t("phone.scan.allow.body")}>
        <Button
          label={t(camera.canAsk ? "phone.scan.allow" : "phone.scan.settings")}
          onPress={camera.ask}
        />
      </Quiet>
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
        <Note>
          <Words size="small">{t("phone.scan.other")}</Words>
        </Note>
      ) : connect.isError ? (
        <ConnectProblem error={connect.error} />
      ) : (
        <Words center live>
          {t(connect.isPending ? "phone.loading" : "phone.scan.aim")}
        </Words>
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
