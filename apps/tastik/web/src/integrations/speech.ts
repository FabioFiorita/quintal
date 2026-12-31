import type { SpeechRecognition } from "@quintal/integrations/speech";
import { createWebSpeech, type BrowserSpeechScope } from "@quintal/integrations/speech/web";

const desktopWithoutSpeechService: BrowserSpeechScope = {};

export function browserSpeech(
  page: BrowserSpeechScope & { readonly desktopApp?: unknown },
): SpeechRecognition {
  return createWebSpeech(page.desktopApp === undefined ? page : desktopWithoutSpeechService);
}
