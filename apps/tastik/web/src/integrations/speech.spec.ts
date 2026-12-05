import { expect, test } from "vitest";
import { browserSpeech } from "./speech.ts";

class BrowserRecognizer {
  start() {}
  stop() {}
  abort() {}
}

test("a browser with speech recognition can dictate", () => {
  expect(browserSpeech({ webkitSpeechRecognition: BrowserRecognizer as never }).isSupported()).toBe(
    true,
  );
  expect(browserSpeech({}).isSupported()).toBe(false);
});

test("the desktop app never dictates, because Electron's browser has no speech service", () => {
  const desktop = { tastikDesktop: {}, webkitSpeechRecognition: BrowserRecognizer as never };
  expect(browserSpeech(desktop).isSupported()).toBe(false);
});
