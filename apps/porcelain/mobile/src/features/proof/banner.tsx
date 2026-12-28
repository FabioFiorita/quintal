import type { ClaimStatus } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { useLanguage } from "../../language.ts";
import { IconPress, Strip, StatusMark, View, Words } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";

export function Banner({
  why,
  title,
  mark,
}: {
  why: string;
  title: string;
  mark?: ClaimStatus | undefined;
}) {
  const { t } = useLanguage();
  const { target, choose } = usePlace();
  const { briefing, claim, path, commit } = target;
  return (
    <Strip label={t("proof.why")} look="raised">
      {briefing && (claim ?? path ?? commit) ? (
        <IconPress
          glyph="previous"
          label={t("briefing.back")}
          onPress={() => choose({ briefing })}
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
