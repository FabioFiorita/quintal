import { type Attached, useUnfolded } from "@porcelain/client";
import { useLanguage } from "../../language.ts";
import { Button, Tray, View, Words } from "../../ui/index.ts";
import { ClaimList } from "../claims/claim-list.tsx";
import { useCounts } from "../counts.ts";
import { EvidenceList } from "../evidence/evidence-list.tsx";
import { usePlace } from "../topic/place.ts";

const atFirst = 4;

export function WholeChange({ attached: { claims, evidence } }: { attached: Attached }) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { topicId, target } = usePlace();
  const { unfolded, fold } = useUnfolded();
  if (claims.length + evidence.length === 0) return null;
  const listed = <Item extends { id: string }>(what: string, items: readonly Item[]) => {
    const key = `${topicId} ${what}`;
    const all = unfolded.has(key) || items.length <= atFirst + 1;
    const shown = all ? items : items.filter(({ id }, at) => at < atFirst || id === target.claim);
    const more = items.length - shown.length;
    return {
      shown,
      more:
        more > 0 ? (
          <View pad="side">
            <Button
              kind="secondary"
              size="compact"
              label={t("whole.more", { number: format(more) })}
              onPress={() => fold(key)}
            />
          </View>
        ) : null,
    };
  };
  const [some, media] = [listed("claims", claims), listed("evidence", evidence)];
  return (
    <Tray done={false}>
      <View pad="head">
        <Words face="heading" heading>
          {t("whole.title")}
        </Words>
      </View>
      <ClaimList claims={some.shown} />
      {some.more}
      <EvidenceList evidence={media.shown} />
      {media.more}
    </Tray>
  );
}
