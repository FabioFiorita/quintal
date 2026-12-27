import { useAt } from "@quintal/ui/hooks/use-render-again-at";
import type {
  SpeechErrorCode,
  SpeechLanguage,
  SpeechRecognition,
  SpeechSession,
} from "../../speech/speech.ts";
import { useEffect, useRef, useState, type RefObject } from "react";

const problemShownFor = 5000;

export interface Dictation {
  readonly supported: boolean;
  readonly listening: boolean;
  readonly problem: SpeechErrorCode | undefined;
  start(typed: string, onText: (text: string) => void, onHeard?: (text: string) => void): void;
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
  const [problem, setProblem] = useState<{ code: SpeechErrorCode; until: number }>();

  useEffect(() => () => abandon(current), []);

  useAt(problem?.until ?? null, () => setProblem(undefined));

  function start(typed: string, onText: (text: string) => void, onHeard?: (text: string) => void) {
    if (listening) return;
    const before = typed.trim();
    let said = "";
    const attempt: Attempt = {};
    const ongoing = () => current.current === attempt;
    let ended = false;
    current.current = attempt;
    setProblem(undefined);
    setListening(true);
    void speech
      .listen({
        language,
        onTranscript: (heard) => {
          if (!ongoing()) return;
          said = before === "" ? heard : `${before} ${heard}`;
          onText(said);
        },
        onError: (code) => {
          if (ongoing()) setProblem({ code, until: Date.now() + problemShownFor });
        },
        onEnd: () => {
          ended = true;
          if (!ongoing()) return;
          current.current = undefined;
          setListening(false);
          if (said !== "") onHeard?.(said);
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
    problem: problem?.code,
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
      setProblem(undefined);
    },
    dismiss: () => setProblem(undefined),
  };
}
