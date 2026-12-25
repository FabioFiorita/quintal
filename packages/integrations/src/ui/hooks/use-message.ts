import { cutBetweenCharacters } from "@quintal/api/contracts/rules";
import { useRef, useState } from "react";
import type { SpeechErrorCode, SpeechLanguage, SpeechRecognition } from "../../speech/speech.ts";
import { useDictation } from "./use-dictation.ts";

export function useMessage({
  speech,
  language,
  limit,
  problemText,
}: {
  speech: SpeechRecognition;
  language: SpeechLanguage;
  limit: number;
  problemText: (code: SpeechErrorCode) => string;
}) {
  const dictation = useDictation(speech, language);
  const [text, setText] = useState("");
  const [spoken, setSpoken] = useState(false);
  const unsent = useRef("");

  function write(next: string) {
    unsent.current = cutBetweenCharacters(next, limit);
    setText(unsent.current);
  }

  return {
    text,
    spoken,
    supported: dictation.supported,
    listening: dictation.listening,
    problem: dictation.problem && problemText(dictation.problem),
    type: (typed: string) => {
      dictation.dismiss();
      write(typed);
      if (typed.trim() === "") setSpoken(false);
    },
    listen: () => {
      const before = text.trim();
      dictation.start((heard) => {
        write([before, heard].filter(Boolean).join(" "));
        setSpoken(true);
      });
    },
    stop: () => dictation.stop(),
    take: () => {
      dictation.dismiss();
      const taken = unsent.current.trim();
      write("");
      setSpoken(false);
      return taken;
    },
  };
}
