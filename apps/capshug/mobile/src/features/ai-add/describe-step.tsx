import type { Dictation } from "@quintal/integrations/speech/dictation";
import { View } from "react-native";
import { Button, IconButton, MainAction, Text, TextField, useLanguage } from "../../ui/index.ts";

export function DescribeStep({
  sentence,
  onChange,
  dictation,
  onListen,
  reading,
  blocked,
  onContinue,
}: {
  sentence: string;
  onChange: (sentence: string) => void;
  dictation: Dictation;
  onListen: () => void;
  reading: boolean;
  blocked: boolean;
  onContinue: (typed: string) => void;
}) {
  const { t } = useLanguage();
  const typed = sentence.trim();
  return (
    <View className="gap-3">
      <View className="flex-row items-end gap-2">
        <View className="flex-1">
          <TextField
            label={t("aiAdd.sentence")}
            value={sentence}
            onChange={onChange}
            placeholder={t("aiAdd.sentenceExample")}
            lines="paragraph"
          />
        </View>
        {dictation.supported ? (
          <View className="min-h-12 justify-center">
            {dictation.listening ? (
              <IconButton
                icon="stop"
                label={t("aiAdd.stopListening")}
                onPress={() => dictation.stop()}
              />
            ) : (
              <IconButton icon="mic" label={t("aiAdd.speak")} onPress={onListen} />
            )}
          </View>
        ) : null}
      </View>
      {dictation.listening ? <Text variant="quiet">{t("aiAdd.listening")}</Text> : null}
      {blocked ? (
        <Button
          kind="secondary"
          label={t("aiAdd.continue")}
          disabled={typed === ""}
          loading={reading}
          onPress={() => onContinue(typed)}
        />
      ) : (
        <MainAction
          label={t("aiAdd.continue")}
          disabled={typed === ""}
          loading={reading}
          onPress={() => onContinue(typed)}
        />
      )}
    </View>
  );
}
