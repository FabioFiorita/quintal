import type { Dictation } from "@quintal/integrations/speech/dictation";
import { View } from "react-native";
import { Button, IconButton, Text, TextField, useLanguage } from "../../ui/index.ts";

export function DescribeStep({
  sentence,
  onChange,
  dictation,
  onListen,
  reading,
  onContinue,
}: {
  sentence: string;
  onChange: (sentence: string) => void;
  dictation: Dictation;
  onListen: () => void;
  reading: boolean;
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
      <Button
        kind={typed === "" ? "secondary" : "primary"}
        label={t("aiAdd.continue")}
        disabled={reading || typed === ""}
        onPress={() => onContinue(typed)}
      />
    </View>
  );
}
