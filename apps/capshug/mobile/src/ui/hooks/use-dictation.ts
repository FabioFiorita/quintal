import type {
  SpeechErrorCode,
  SpeechLanguage,
  SpeechRecognition,
  SpeechSession,
} from "@quintal/integrations/speech";
import { useEffect, useRef, useState } from "react";

export function useDictation(speech: SpeechRecognition, language: SpeechLanguage) {
  const session = useRef<SpeechSession | null>(null);
  const closed = useRef(false);
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<SpeechErrorCode | null>(null);

  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
      session.current?.cancel();
      session.current = null;
    };
  }, []);

  async function start(onText: (text: string) => void) {
    session.current?.cancel();
    setProblem(null);
    setListening(true);
    let ended = false;
    const opened = await speech.listen({
      language,
      onTranscript: (text) => onText(text),
      onError: setProblem,
      onEnd: () => {
        ended = true;
        setListening(false);
      },
    });
    if (closed.current) opened.cancel();
    else if (!ended) session.current = opened;
  }

  return {
    supported: speech.isSupported(),
    listening,
    problem,
    start,
    stop: () => {
      session.current?.stop();
      session.current = null;
    },
  };
}
