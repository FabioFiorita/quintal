import { useDictation } from "@quintal/integrations/speech/dictation";
import { IconButton } from "@quintal/ui/web";
import { useIntegrations } from "../../integrations/index.tsx";
import { useLanguage } from "../../language.tsx";
import { MicIcon, SquareIcon } from "../../ui/icons.ts";

export function useDictationField({
  text,
  onText,
  onStart,
  disabled,
}: {
  text: string;
  onText: (text: string) => void;
  onStart?: (typed: string) => void;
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
    onStart?.(typed);
    dictation.start((heard) => onText(typed === "" ? heard : `${typed} ${heard}`));
  }

  return {
    supported: dictation.supported,
    listening: dictation.listening,
    cancel: () => dictation.cancel(),
    dismiss: () => dictation.dismiss(),
    placeholder: (otherwise: string) =>
      dictation.listening ? t("dictation.listening") : otherwise,
    problem: dictation.problem ? t(`dictation.error.${dictation.problem}`) : undefined,
    mic: dictation.supported ? (
      <IconButton
        variant={dictation.listening ? "default" : "ghost"}
        className={dictation.listening ? undefined : "text-muted-foreground hover:text-foreground"}
        label={t(dictation.listening ? "dictation.stop" : "dictation.start")}
        disabled={disabled}
        onClick={toggle}
      >
        {dictation.listening ? (
          <SquareIcon aria-hidden="true" className="fill-current" />
        ) : (
          <MicIcon aria-hidden="true" />
        )}
      </IconButton>
    ) : undefined,
  };
}
