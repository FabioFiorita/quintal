import { noSamplesWords } from "@porcelain/client";
import type { ChangeSamples } from "@porcelain/contracts";
import { View } from "react-native";
import { Button, Notice, Text, useLanguage } from "../../ui/index.ts";
import { useDates } from "../counts.ts";
import { Failure } from "../loaded.tsx";

export function Reading({
  words,
  looking: { working, failed, error, silentAccount },
  onLook,
}: {
  words: string;
  looking: {
    working: boolean;
    failed: boolean;
    error: unknown;
    silentAccount: string | undefined;
  };
  onLook: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Notice
      actions={
        <Button
          size="compact"
          label={t(failed ? "app.retry" : "samples.show")}
          loading={working}
          onPress={onLook}
        />
      }
    >
      {failed ? (
        error ? (
          <Failure error={error} />
        ) : (
          <Text variant="error">{noSamplesWords(t, { silentAccount })}</Text>
        )
      ) : (
        <Text variant="quiet" live>
          {working ? t("samples.working") : words}
        </Text>
      )}
    </Notice>
  );
}

export function ReadAt({
  look: { headSha, lookedAt },
  moved,
  onAgain,
}: {
  look: ChangeSamples;
  moved: string | undefined;
  onAgain: () => void;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  return (
    <View className="flex-row items-center gap-3 px-3">
      <View className="flex-1">
        <Text variant="quiet">
          {t("samples.at", { sha: headSha.slice(0, 9), when: dates.day(lookedAt) })}
          {moved ? ` ${moved}` : null}
        </Text>
      </View>
      <Button kind="secondary" size="compact" label={t("samples.again")} onPress={onAgain} />
    </View>
  );
}
