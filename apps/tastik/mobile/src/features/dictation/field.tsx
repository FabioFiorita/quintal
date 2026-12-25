import { useDictation } from "@quintal/integrations/speech/dictation";
import { useIntegrations } from "../../integrations/provider.ts";
import { IconButton, useLanguage } from "../../ui/index.ts";

export function useDictationField({
  text,
  onText,
  onStart,
  onHeard,
  disabled,
}: {
  text: string;
  onText: (text: string) => void;
  onStart?: () => void;
  onHeard?: (text: string) => void;
  disabled: boolean;
}) {
  const { t, locale } = useLanguage();
  const { speech } = useIntegrations();
  const dictation = useDictation(speech, locale);

  function toggle() {
    if (dictation.listening) {
      dictation.stop();
      return;
    }
    onStart?.();
    dictation.start(text, onText, onHeard);
  }

  return {
    listening: dictation.listening,
    cancel: () => dictation.cancel(),
    dismiss: () => dictation.dismiss(),
    placeholder: (otherwise: string) =>
      dictation.listening ? t("dictation.listening") : otherwise,
    problem: dictation.problem ? t(`dictation.error.${dictation.problem}`) : undefined,
    mic: dictation.supported ? (
      <IconButton
        icon={dictation.listening ? "stop" : "mic"}
        label={t(dictation.listening ? "dictation.stop" : "dictation.start")}
        tone="quiet"
        selected={dictation.listening}
        disabled={disabled}
        onPress={toggle}
      />
    ) : undefined,
  };
}
