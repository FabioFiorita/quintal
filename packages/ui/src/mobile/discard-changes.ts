import { usePreventRemove } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

type DiscardKey = "discard.title" | "discard.detail" | "discard.keep" | "discard.confirm";

export function useChanged<Values extends object>(values: Values): boolean {
  const [opened] = useState(values);
  return Object.entries(values).some(([key, value]) => value !== opened[key as keyof Values]);
}

export function createDiscardChanges(useLanguage: () => { t: (key: DiscardKey) => string }) {
  return function useDiscardChanges(changed: boolean) {
    const { t } = useLanguage();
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
  };
}
