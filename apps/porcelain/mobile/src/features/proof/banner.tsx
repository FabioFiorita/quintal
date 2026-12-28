import type { ClaimStatus } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { useLanguage } from "../../language.ts";
import { Strip, StatusMark, View, Words } from "../../ui/index.ts";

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
  return (
    <Strip label={t("proof.why")} look="raised">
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
