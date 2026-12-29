import type { Shown } from "@porcelain/client";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { IconButton, StatusMark, Strip, Text } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";

export function Banner({ why, title, mark, children }: Shown & { children?: ReactNode }) {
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
      {mark ? <StatusMark mark={mark} size={20} /> : null}
      <View className="flex-1">
        <Text variant="quiet">{why}</Text>
        <Text variant="label" lines={2}>
          {title}
        </Text>
      </View>
      {children}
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
