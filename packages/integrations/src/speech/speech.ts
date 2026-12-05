export const speechLocales = { en: "en-US", "pt-BR": "pt-BR" } as const;

export type SpeechLanguage = keyof typeof speechLocales;

export const speechErrorCodes = [
  "not_supported",
  "permission_denied",
  "no_speech",
  "failed",
] as const;

export type SpeechErrorCode = (typeof speechErrorCodes)[number];

export interface ListenOptions {
  readonly language: SpeechLanguage;
  readonly onTranscript: (text: string, isFinal: boolean) => void;
  readonly onError?: (code: SpeechErrorCode) => void;
  readonly onEnd?: () => void;
}

export interface SpeechSession {
  stop(): void;
  cancel(): void;
}

export interface SpeechRecognition {
  isSupported(): boolean;
  listen(options: ListenOptions): Promise<SpeechSession>;
}
