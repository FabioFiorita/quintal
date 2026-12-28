import type { Shown } from "@porcelain/client";
import type { ReactNode } from "react";
import { useLanguage } from "../../language.ts";
import { IconPress, Strip, StatusMark, View, Words } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";

export function Banner({ why, title, mark, children }: Shown & { children?: ReactNode }) {
  const { t } = useLanguage();
  const { target, choose } = usePlace();
  return (
    <Strip label={t("proof.why")} look="raised">
      {target.briefing === "behind" ? (
        <IconPress
          glyph="previous"
          label={t("briefing.back")}
          onPress={() => choose({ briefing: "open" })}
        />
      ) : null}
      {mark ? <StatusMark mark={mark} size={20} /> : null}
      <View fill>
        <Words size="tiny" tone="quiet">
          {why}
        </Words>
        <Words face="strong" lines={2}>
          {title}
        </Words>
      </View>
      {children}
    </Strip>
  );
}

export function PathLine({ path, children }: { path: string; children?: ReactNode }) {
  return (
    <Strip label={path} look="sunk">
      <View fill>
        <Words size="tiny" face="mono" lines={1} cut="head">
          {path}
        </Words>
      </View>
      {children}
    </Strip>
  );
}
