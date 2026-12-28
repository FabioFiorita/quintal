import { readLink } from "@porcelain/client";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import {
  ActionScreen,
  Button,
  Logo,
  MainAction,
  Note,
  TextField,
  View,
  Words,
} from "../../ui/index.ts";
import { machineAddress } from "./address.ts";
import { ConnectProblem, useConnectMachine } from "./use-connect-machine.tsx";

export function ConnectScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const [pasted, setPasted] = useState("");
  const [written, setWritten] = useState("");
  const [asked, setAsked] = useState(false);
  const connect = useConnectMachine();
  const { address, token } = readLink(pasted);
  const place = address ?? machineAddress(written);
  const submit = () => {
    if (token === "") return;
    if (place) connect.mutate({ address: place, token });
    else setAsked(true);
  };
  return (
    <>
      <Stack.Screen options={{ headerRight: undefined }} />
      <ActionScreen>
        <View gap="small">
          <Logo />
          <Words size="huge" face="heading" heading>
            {t("pair.title")}
          </Words>
          <Words tone="quiet">{t("phone.connect.where")}</Words>
        </View>
        <Button
          kind="secondary"
          icon="camera"
          label={t("phone.scan")}
          onPress={() => router.navigate("/scan")}
        />
        <TextField
          label={t("pair.token")}
          keyboard="url"
          value={pasted}
          onChange={setPasted}
          onSubmit={submit}
        />
        {asked && address === undefined ? (
          <>
            <Note>
              <Words size="small">{t("phone.address.missing")}</Words>
            </Note>
            <TextField
              label={t("phone.address")}
              keyboard="url"
              value={written}
              onChange={setWritten}
              onSubmit={submit}
            />
          </>
        ) : null}
        <ConnectProblem error={connect.error} />
        <MainAction
          label={t("pair.connect")}
          disabled={token === "" || (asked && place === undefined)}
          loading={connect.isPending}
          onPress={submit}
        />
      </ActionScreen>
    </>
  );
}
