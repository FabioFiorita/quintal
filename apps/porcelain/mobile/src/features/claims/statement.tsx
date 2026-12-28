import type { Claim } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { View, Words, type WordsTone } from "../../ui/index.ts";

const tones: Record<Claim["status"], WordsTone> = {
  proven: "celadon",
  doubt: "amber",
  stale: "amber",
  unchecked: "quiet",
};

export function Statement({ claim: { statement, verdictNote, status } }: { claim: Claim }) {
  const { t } = useLanguage();
  return (
    <>
      <Words>{statement}</Words>
      {verdictNote ? (
        <View ground={status === "doubt" ? "amber" : "sunk"} pad="all">
          <Words size="small">
            <Words size="small" face="strong" tone={tones[status]}>
              {t("claim.verdict")}
            </Words>{" "}
            {verdictNote}
          </Words>
        </View>
      ) : null}
    </>
  );
}
