import { useSamplesInReview } from "@porcelain/client";
import type { ChangedFile, TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { FoldRow, Rows, Text } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";
import { ReadAt, Reading } from "./reading.tsx";
import { SampleCard, SampleFlow } from "./sample-card.tsx";

export function ReviewSamples({
  detail: { topic },
  files,
}: {
  detail: TopicDetail;
  files: readonly ChangedFile[];
}) {
  const { t } = useLanguage();
  const { target, prove, beside } = usePlace();
  const [open, setOpen] = useState(false);
  const samples = useSamplesInReview(topic, files);
  if (!samples) return null;
  const { found, isCurrent, parts, placeOf, look, working, failed } = samples;
  const lookNow = () => {
    setOpen(true);
    look();
  };
  return (
    <View className="gap-3">
      {found && !working ? (
        <Rows>
          <FoldRow
            label={`${t("samples.title")}, ${parts}`}
            open={open}
            onPress={() => setOpen(!open)}
          >
            <View className="flex-1 py-2">
              <Text variant="label">{t("samples.title")}</Text>
              {parts ? (
                <Text variant="quiet" lines={1}>
                  {parts}
                </Text>
              ) : null}
            </View>
          </FoldRow>
        </Rows>
      ) : null}
      {!found || working || failed ? (
        <Reading words={t("samples.change.body")} looking={samples} onLook={lookNow} />
      ) : null}
      {found && open && !working ? (
        <>
          {found.samples.length === 0 ? (
            <View className="px-3">
              <Text variant="quiet">{t("samples.change.empty")}</Text>
            </View>
          ) : null}
          <SampleFlow
            samples={found.samples}
            cardOf={(sample) => (
              <SampleCard
                sample={sample}
                open={beside ? target.path : undefined}
                onOpen={(path) => prove(placeOf(sample, path))}
              />
            )}
          />
          <ReadAt
            look={found}
            moved={isCurrent ? undefined : t("samples.change.moved")}
            onAgain={lookNow}
          />
        </>
      ) : null}
    </View>
  );
}
