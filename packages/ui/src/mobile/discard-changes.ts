import { usePreventRemove } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { useScreenLanguage } from "./language.ts";

export function useChanged<Values extends object>(values: Values): boolean {
  const [opened] = useState(values);
  return Object.entries(values).some(([key, value]) => value !== opened[key as keyof Values]);
}

export function useDiscardChanges(changed: boolean) {
  const { t } = useScreenLanguage();
  const [leaving, setLeaving] = useState(false);
  const allowLeaving = usePreventRemove(changed && !leaving, ({ repeat }) =>
    Alert.alert(t("discard.title"), t("discard.detail"), [
      { text: t("discard.keep"), style: "cancel" },
      {
        text: t("discard.confirm"),
        style: "destructive",
        onPress: () => {
          setLeaving(true);
          repeat();
        },
      },
    ]),
  );
  return () => {
    setLeaving(true);
    allowLeaving();
  };
}
