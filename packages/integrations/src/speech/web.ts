import { oneSessionAtATime } from "./session.ts";
import { speechLocales, type SpeechErrorCode, type SpeechRecognition } from "./speech.ts";

export interface BrowserSpeechResultEvent {
  readonly results: ArrayLike<{ readonly isFinal: boolean } & ArrayLike<{ transcript: string }>>;
}

export interface BrowserSpeechErrorEvent {
  readonly error: string;
}

export interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechResultEvent) => void) | null;
  onerror: ((event: BrowserSpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export interface BrowserSpeechScope {
  readonly SpeechRecognition?: new () => BrowserSpeechRecognition;
  readonly webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
}

const browserErrors = new Map<string, SpeechErrorCode>([
  ["not-allowed", "permission_denied"],
  ["service-not-allowed", "permission_denied"],
  ["no-speech", "no_speech"],
  ["language-not-supported", "not_supported"],
]);

function transcriptOf({ results }: BrowserSpeechResultEvent) {
  const all = Array.from(results);
  return {
    text: all
      .map((result) => result[0]?.transcript ?? "")
      .join("")
      .trim(),
    isFinal: all.every((result) => result.isFinal),
  };
}

export function createWebSpeech(
  scope: BrowserSpeechScope = globalThis as BrowserSpeechScope,
): SpeechRecognition {
  const Recognition = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
  const open = oneSessionAtATime();

  return {
    isSupported: () => Recognition !== undefined,
    async listen(options) {
      const listening = open(options);
      if (!Recognition) {
        listening.fail("not_supported");
        return listening.session;
      }
      const recognition = new Recognition();
      recognition.lang = speechLocales[options.language];
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const { text, isFinal } = transcriptOf(event);
        if (text) listening.hear(text, isFinal);
      };
      recognition.onerror = ({ error }) => {
        if (error === "aborted") return listening.end();
        listening.fail(browserErrors.get(error) ?? "failed");
      };
      recognition.onend = () => listening.end();
      listening.attach({
        stop: () => recognition.stop(),
        abort: () => recognition.abort(),
        detach() {
          recognition.onresult = null;
          recognition.onerror = null;
          recognition.onend = null;
        },
      });
      try {
        recognition.start();
      } catch {
        listening.fail("failed");
      }
      return listening.session;
    },
  };
}
