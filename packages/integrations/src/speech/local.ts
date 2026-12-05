import { oneSessionAtATime, type Listening } from "./session.ts";
import {
  speechLocales,
  type SpeechErrorCode,
  type SpeechLanguage,
  type SpeechRecognition,
} from "./speech.ts";

export type LocalSpeechReply =
  | { readonly transcript: string }
  | { readonly error: Exclude<SpeechErrorCode, "not_supported"> };

export type LocalSpeechCall =
  | { readonly call: "listen"; readonly language: SpeechLanguage; readonly locale: string }
  | { readonly call: "stop" }
  | { readonly call: "cancel" };

export interface LocalSpeechOptions {
  readonly supported?: boolean;
  readonly reply?: LocalSpeechReply;
}

function partials(transcript: string) {
  const words = transcript.split(" ").filter(Boolean);
  return words.map((_, index) => words.slice(0, index + 1).join(" "));
}

export function createLocalSpeech({ supported = true, reply }: LocalSpeechOptions = {}) {
  let isSupported = supported;
  let nextReply = reply;
  const calls: LocalSpeechCall[] = [];
  let active: { listening: Listening; heard: string } | undefined;
  const open = oneSessionAtATime();

  const hear = (text: string, isFinal: boolean) => {
    if (!active) return;
    active.heard = isFinal ? "" : text;
    active.listening.hear(text, isFinal);
  };
  const fail = (code: SpeechErrorCode) => active?.listening.fail(code);
  const finish = () => active?.listening.end();

  const play = (played: LocalSpeechReply) => {
    if ("error" in played) return fail(played.error);
    for (const text of partials(played.transcript)) hear(text, false);
    hear(played.transcript, true);
    finish();
  };

  const speech: SpeechRecognition = {
    isSupported: () => isSupported,
    async listen(options) {
      const listening = open(options);
      if (!isSupported) {
        listening.fail("not_supported");
        return listening.session;
      }
      calls.push({
        call: "listen",
        language: options.language,
        locale: speechLocales[options.language],
      });
      const session = { listening, heard: "" };
      active = session;
      listening.attach({
        stop() {
          calls.push({ call: "stop" });
          if (session.heard) hear(session.heard, true);
          finish();
        },
        abort() {
          calls.push({ call: "cancel" });
        },
        detach() {
          if (active === session) active = undefined;
        },
      });
      const played = nextReply;
      if (played) queueMicrotask(() => active === session && play(played));
      return listening.session;
    },
  };

  return {
    speech,
    hear,
    fail,
    finish,
    listening: () => active !== undefined,
    read: () => calls.map((call) => ({ ...call })),
    setSupported(next: boolean) {
      isSupported = next;
    },
    setReply(next: LocalSpeechReply | undefined) {
      nextReply = next;
    },
  };
}
