import { describe } from "vitest";
import { createLocalSpeech } from "./local.ts";
import { testSpeechRecognition } from "./testing.ts";

describe("local speech recognition", () => {
  testSpeechRecognition(({ supported }) => {
    const local = createLocalSpeech({ supported });
    return {
      ...local,
      locales: () => local.read().flatMap((call) => (call.call === "listen" ? [call.locale] : [])),
    };
  });
});
