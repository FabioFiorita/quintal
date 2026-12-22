import type { Dictation } from "@quintal/integrations/speech/dictation";
import { View } from "react-native";
import {
  Button,
  Icon,
  MainAction,
  Pulse,
  SecondaryAction,
  Text,
  TextField,
  useLanguage,
} from "../../ui/index.ts";

function Listening() {
  const { t } = useLanguage();
  return (
    <View className="items-center gap-4 pt-6" accessibilityLiveRegion="polite">
      <Pulse>
        <View className="size-20 items-center justify-center rounded-full bg-selected/15">
          <View className="size-14 items-center justify-center rounded-full bg-primary">
            <Icon name="mic" size={26} tone="onAction" />
          </View>
        </View>
      </Pulse>
      <View className="gap-1">
        <Text variant="heading" center>
          {t("aiAdd.listening")}
        </Text>
        <Text variant="quiet" center>
          {t("aiAdd.listeningHint")}
        </Text>
      </View>
    </View>
  );
}

export function DescribeStep({
  sentence,
  onChange,
  dictation,
  onListen,
  blocked,
  onContinue,
}: {
  sentence: string;
  onChange: (sentence: string) => void;
  dictation: Dictation;
  onListen: () => void;
  blocked: boolean;
  onContinue: (typed: string) => void;
}) {
  const { t } = useLanguage();
  const typed = sentence.trim();
  const proceed = {
    label: t("aiAdd.continue"),
    disabled: typed === "",
    onPress: () => onContinue(typed),
  };
  const voice = dictation.listening
    ? { label: t("aiAdd.stopListening"), onPress: () => dictation.stop() }
    : { label: t("aiAdd.speak"), onPress: onListen };
  return (
    <View className="gap-3">
      <TextField
        label={t("aiAdd.sentence")}
        value={sentence}
        onChange={onChange}
        placeholder={t("aiAdd.sentenceExample")}
        lines="paragraph"
      />
      {dictation.listening ? <Listening /> : null}
      {blocked ? <Button kind="secondary" {...proceed} /> : <MainAction {...proceed} />}
      {dictation.supported ? (
        blocked ? (
          <Button kind="secondary" {...voice} />
        ) : (
          <SecondaryAction {...voice} />
        )
      ) : null}
    </View>
  );
}
