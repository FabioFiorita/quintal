import { useDictation } from "@quintal/integrations/speech/dictation";
import { IconButton } from "@quintal/ui/web";
import { useRef } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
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
  onStart?: () => void;
  disabled: boolean;
}) {
  const { t, locale } = useLanguage();
  const { speech } = useIntegrations();
  const dictation = useDictation(speech, locale);
  const typedBefore = useRef("");

  function toggle() {
    if (dictation.listening) {
      dictation.stop();
      return;
    }
    const typed = text.trim();
    typedBefore.current = typed;
    onStart?.();
    dictation.start((heard) => onText(typed === "" ? heard : `${typed} ${heard}`));
  }

  return {
    listening: dictation.listening,
    cancel: () => dictation.cancel(),
    undo: () => {
      dictation.cancel();
      onText(typedBefore.current);
    },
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
