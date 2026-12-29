import type { Claim } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Card, StatusText, Text } from "../../ui/index.ts";

const tones = { proven: "celadon", doubt: "amber", stale: "amber", unchecked: undefined } as const;

export function Statement({ claim: { statement, verdictNote, status } }: { claim: Claim }) {
  const { t } = useLanguage();
  const tone = tones[status];
  return (
    <>
      <Text>{statement}</Text>
      {verdictNote ? (
        <Card>
          {tone ? (
            <StatusText tone={tone}>{t("claim.verdict.title")}</StatusText>
          ) : (
            <Text variant="section">{t("claim.verdict.title")}</Text>
          )}
          <Text>{verdictNote}</Text>
        </Card>
      ) : null}
    </>
  );
}
