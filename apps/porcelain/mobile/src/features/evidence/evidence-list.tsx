import type { ReactNode } from "react";
import { useLanguage } from "../../language.ts";
import { Badge, Scroll, View, Words } from "../../ui/index.ts";
import type { Review } from "../changes/use-review.ts";
import { usePlace } from "../topic/place.ts";
import { EvidenceRows } from "./evidence-rows.tsx";

export function EvidenceList({ review, lead }: { review: Review; lead: ReactNode }) {
  const { t } = useLanguage();
  const { choose } = usePlace();
  const homes = review.homes.filter(({ evidence }) => evidence.length > 0);
  return (
    <>
      <View layout="row" pad="bar">
        {lead}
      </View>
      <Scroll paper tight>
        {homes.map(({ key, title, path, evidence }) => (
          <View key={key}>
            <View layout="row" gap="small" pad="side">
              <View fill>
                <Words face="heading" heading>
                  {path ? title || t("changes.group.other") : t("whole.title")}
                </Words>
              </View>
              {path ? (
                <Badge
                  glyph="file"
                  label={t("evidence.toChange")}
                  accessibilityLabel={`${t("evidence.toChange")}: ${title}`}
                  onPress={() => choose({ list: "changes", scope: review.scope, path })}
                />
              ) : null}
            </View>
            <EvidenceRows evidence={evidence} />
          </View>
        ))}
      </Scroll>
    </>
  );
}
