import { useDictation } from "@quintal/integrations/speech/dictation";
import { useIntegrations } from "../../integrations/provider.ts";
import { IconButton, useLanguage } from "../../ui/index.ts";

export function useDictationField({
  text,
  onText,
  onStart,
  disabled,
}: {
  text: string;
  onText: (text: string) => void;
  onStart?: () => void;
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
    const typed = text.trim();
    onStart?.();
    dictation.start((heard) => onText(typed === "" ? heard : `${typed} ${heard}`));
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
