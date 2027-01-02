import type { FindingShown } from "@porcelain/client";
import { View } from "react-native";
import { Button, LoadingNote, Notice, Text, useLanguage } from "../../ui/index.ts";
import { Failure } from "../loaded.tsx";

const Working = ({ words }: { words: string }) => (
  <View className="px-3">
    <LoadingNote>{words}</LoadingNote>
  </View>
);

export function Finding({ state: { working, error, problem }, words, onRetry }: FindingShown) {
  const { t } = useLanguage();
  if (working) return <Working words={words} />;
  if (!error && problem === undefined) return null;
  return (
    <Notice actions={<Button size="compact" label={t("app.retry")} onPress={onRetry} />}>
      {error ? <Failure error={error} /> : <Text variant="error">{problem ?? ""}</Text>}
    </Notice>
  );
}
