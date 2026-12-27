import {
  ExpoSpeechRecognitionModule,
  type ExpoSpeechRecognitionErrorCode,
} from "expo-speech-recognition";
import { oneSessionAtATime } from "./session.ts";
import { speechLocales, type SpeechErrorCode, type SpeechRecognition } from "./speech.ts";

const phoneErrors = new Map<ExpoSpeechRecognitionErrorCode, SpeechErrorCode>([
  ["not-allowed", "permission_denied"],
  ["no-speech", "no_speech"],
  ["speech-timeout", "no_speech"],
  ["service-not-allowed", "not_supported"],
  ["language-not-supported", "not_supported"],
]);

type Microphone = "ready" | "just_allowed" | "permission_denied" | "failed";

async function askForTheMicrophone(): Promise<Microphone> {
  try {
    const before = await ExpoSpeechRecognitionModule.getPermissionsAsync();
    if (before.granted) return "ready";
    const answer = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    return answer.granted ? "just_allowed" : "permission_denied";
  } catch {
    return "failed";
  }
}

export function createExpoSpeech(): SpeechRecognition {
  const recognizer = ExpoSpeechRecognitionModule;
  const supported = recognizer.isRecognitionAvailable();
  const open = oneSessionAtATime();

  return {
    isSupported: () => supported,
    async listen(options) {
      if (!supported) {
        const listening = open(options);
        listening.fail("not_supported");
        return listening.session;
      }
      const microphone = await askForTheMicrophone();
      const listening = open(options);
      if (microphone === "just_allowed") {
        listening.end();
        return listening.session;
      }
      if (microphone !== "ready") {
        listening.fail(microphone);
        return listening.session;
      }
      const subscriptions = [
        recognizer.addListener("result", ({ isFinal, results }) => {
          const text = results[0]?.transcript.trim();
          if (text) listening.hear(text, isFinal);
        }),
        recognizer.addListener("error", ({ error }) =>
          listening.fail(phoneErrors.get(error) ?? "failed"),
        ),
        recognizer.addListener("end", () => listening.end()),
      ];
      listening.attach({
        stop: () => recognizer.stop(),
        abort: () => recognizer.abort(),
        detach: () => {
          for (const subscription of subscriptions) subscription.remove();
        },
      });
      try {
        recognizer.start({
          lang: speechLocales[options.language],
          interimResults: true,
          continuous: false,
          requiresOnDeviceRecognition: recognizer.supportsOnDeviceRecognition(),
        });
      } catch {
        listening.fail("failed");
      }
      return listening.session;
    },
  };
}
