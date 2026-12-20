import type {
  SpeechErrorCode,
  SpeechLanguage,
  SpeechRecognition,
  SpeechSession,
} from "../../speech/speech.ts";
import { useEffect, useRef, useState, type RefObject } from "react";

export interface Dictation {
  readonly supported: boolean;
  readonly listening: boolean;
  readonly problem: SpeechErrorCode | undefined;
  start(onText: (text: string) => void, onFinish?: () => void): void;
  stop(): void;
  cancel(): void;
  dismiss(): void;
}

interface Attempt {
  session?: SpeechSession;
  stopped?: boolean;
}

function abandon(current: RefObject<Attempt | undefined>) {
  const attempt = current.current;
  current.current = undefined;
  attempt?.session?.cancel();
}

export function useDictation(speech: SpeechRecognition, language: SpeechLanguage): Dictation {
  const current = useRef<Attempt | undefined>(undefined);
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<SpeechErrorCode>();

  useEffect(() => () => abandon(current), []);

  function start(onText: (text: string) => void, onFinish?: () => void) {
    if (listening) return;
    const attempt: Attempt = {};
    const ongoing = () => current.current === attempt;
    let ended = false;
    current.current = attempt;
    setProblem(undefined);
    setListening(true);
    void speech
      .listen({
        language,
        onTranscript: (text) => {
          if (ongoing()) onText(text);
        },
        onError: (code) => {
          if (ongoing()) setProblem(code);
        },
        onEnd: () => {
          ended = true;
          if (!ongoing()) return;
          current.current = undefined;
          setListening(false);
          onFinish?.();
        },
      })
      .then((session) => {
        if (ended) return;
        if (!ongoing()) {
          session.cancel();
          return;
        }
        attempt.session = session;
        if (attempt.stopped) session.stop();
      });
  }

  return {
    supported: speech.isSupported(),
    listening,
    problem,
    start,
    stop: () => {
      const attempt = current.current;
      if (attempt === undefined) return;
      attempt.stopped = true;
      attempt.session?.stop();
    },
    cancel: () => {
      abandon(current);
      setListening(false);
    },
    dismiss: () => setProblem(undefined),
  };
}
