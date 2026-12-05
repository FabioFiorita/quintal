import type { ListenOptions, SpeechErrorCode, SpeechSession } from "./speech.ts";

export interface Recognizer {
  stop(): void;
  abort(): void;
  detach(): void;
}

export interface Listening {
  readonly session: SpeechSession;
  hear(text: string, isFinal: boolean): void;
  fail(code: SpeechErrorCode): void;
  end(): void;
  attach(recognizer: Recognizer): void;
}

export function oneSessionAtATime() {
  let current: SpeechSession | undefined;

  return function open(options: ListenOptions): Listening {
    current?.cancel();
    let state: "listening" | "stopping" | "ended" = "listening";
    let recognizer: Recognizer | undefined;

    const end = () => {
      if (state === "ended") return;
      state = "ended";
      recognizer?.detach();
      if (current === session) current = undefined;
      options.onEnd?.();
    };

    const session: SpeechSession = {
      stop() {
        if (state !== "listening") return;
        state = "stopping";
        recognizer?.stop();
      },
      cancel() {
        if (state === "ended") return;
        const listening = recognizer;
        end();
        listening?.abort();
      },
    };
    current = session;

    return {
      session,
      hear(text, isFinal) {
        if (state !== "ended") options.onTranscript(text, isFinal);
      },
      fail(code) {
        if (state === "ended") return;
        options.onError?.(code);
        end();
      },
      end,
      attach(next) {
        recognizer = next;
      },
    };
  };
}
