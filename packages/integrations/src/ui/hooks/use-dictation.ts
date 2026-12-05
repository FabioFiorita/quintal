import type {
  SpeechErrorCode,
  SpeechLanguage,
  SpeechRecognition,
  SpeechSession,
} from "../../speech/speech.ts";
import { useEffect, useRef, useState } from "react";

export interface Dictation {
  readonly supported: boolean;
  readonly listening: boolean;
  readonly problem: SpeechErrorCode | undefined;
  start(onText: (text: string) => void): void;
  stop(): void;
  cancel(): void;
  dismiss(): void;
}

export function useDictation(speech: SpeechRecognition, language: SpeechLanguage): Dictation {
  const session = useRef<SpeechSession | undefined>(undefined);
  const mounted = useRef(true);
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<SpeechErrorCode>();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      session.current?.cancel();
      session.current = undefined;
    };
  }, []);

  function start(onText: (text: string) => void) {
    if (listening) return;
    let ended = false;
    setProblem(undefined);
    setListening(true);
    void speech
      .listen({
        language,
        onTranscript: (text) => onText(text),
        onError: setProblem,
        onEnd: () => {
          ended = true;
          session.current = undefined;
          setListening(false);
        },
      })
      .then((opened) => {
        if (!mounted.current) opened.cancel();
        else if (!ended) session.current = opened;
      });
  }

  return {
    supported: speech.isSupported(),
    listening,
    problem,
    start,
    stop: () => session.current?.stop(),
    cancel: () => session.current?.cancel(),
    dismiss: () => setProblem(undefined),
  };
}
