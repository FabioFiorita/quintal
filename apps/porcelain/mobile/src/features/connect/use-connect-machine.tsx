import { refusal, refusedWith } from "@porcelain/client";
import { useMutation } from "@tanstack/react-query";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { connectTo } from "../../machine.ts";
import { Text } from "../../ui/index.ts";
import { Failure } from "../loaded.tsx";

export const useConnectMachine = () => useMutation({ mutationFn: connectTo });

export function ConnectProblem({ error }: { error: unknown }) {
  const { t } = useLanguage();
  if (!error) return null;
  if (refusedWith(error, "not_connected")) return <Text variant="error">{t("pair.refused")}</Text>;
  if (refusal(error)) return <Failure error={error} />;
  return (
    <View className="gap-1">
      <Text variant="error">{t("unreachable.title")}</Text>
      <Text variant="quiet">{t("unreachable.body")}</Text>
    </View>
  );
}
