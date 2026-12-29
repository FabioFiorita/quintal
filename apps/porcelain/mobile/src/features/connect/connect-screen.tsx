import { machineAddress, readLink } from "@porcelain/contracts/rules";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useConnection } from "../../kept.ts";
import { useLanguage } from "../../language.ts";
import {
  ActionScreen,
  Button,
  Logo,
  MainAction,
  SecondaryAction,
  Text,
  TextField,
} from "../../ui/index.ts";
import { ConnectProblem, useConnectMachine } from "./use-connect-machine.tsx";

export function ConnectScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const [typing, setTyping] = useState(false);
  const ended = useConnection() !== null;
  if (typing) return <TypedConnection />;
  return (
    <ActionScreen>
      <View className="gap-2">
        <Logo />
        <Text variant="title">{t("pair.title")}</Text>
        <Text variant="quiet">{t(ended ? "signIn.ended" : "pair.signIn")}</Text>
      </View>
      <MainAction label={t("signIn.submit")} onPress={() => router.navigate("/sign-in")} />
      <SecondaryAction label={t("pair.typed")} onPress={() => setTyping(true)} />
    </ActionScreen>
  );
}

function TypedConnection() {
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
        <View className="gap-2">
          <Logo />
          <Text variant="title">{t("pair.title")}</Text>
          <Text variant="quiet">{t("phone.connect.where")}</Text>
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
            <Text variant="error">{t("pair.address.missing")}</Text>
            <TextField
              label={t("pair.address")}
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
