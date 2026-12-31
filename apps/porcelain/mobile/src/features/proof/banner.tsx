import type { ReactNode } from "react";
import { View } from "react-native";
import { IconButton, Strip, Text, useLanguage } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";

export function Banner({ why, title }: { why: string; title: string }) {
  const { t } = useLanguage();
  const { target, choose } = usePlace();
  return (
    <Strip label={t("proof.why")}>
      {target.briefing === "behind" ? (
        <IconButton
          icon="previous"
          label={t("briefing.back")}
          onPress={() => choose({ briefing: "open" })}
        />
      ) : null}
      <View className="flex-1">
        <Text variant="quiet">{why}</Text>
        <Text variant="label" lines={2}>
          {title}
        </Text>
      </View>
    </Strip>
  );
}

export function PathLine({ path, children }: { path: string; children?: ReactNode }) {
  return (
    <Strip label={path}>
      <View className="flex-1">
        <Text variant="code" lines={1} cut="head">
          {path}
        </Text>
      </View>
      {children}
    </Strip>
  );
}
