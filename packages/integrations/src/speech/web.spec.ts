import { describe, expect, test } from "vitest";
import type { SpeechErrorCode } from "./speech.ts";
import { testSpeechRecognition, type RecognizerError } from "./testing.ts";
import {
  createWebSpeech,
  type BrowserSpeechErrorEvent,
  type BrowserSpeechRecognition,
  type BrowserSpeechResultEvent,
} from "./web.ts";

const browserErrors: Record<RecognizerError, string> = {
  permission_denied: "not-allowed",
  no_speech: "no-speech",
  failed: "network",
};

function fakeBrowser() {
  const recognitions: FakeRecognition[] = [];

  class FakeRecognition implements BrowserSpeechRecognition {
    lang = "";
    continuous = true;
    interimResults = false;
    maxAlternatives = 5;
    onresult: ((event: BrowserSpeechResultEvent) => void) | null = null;
    onerror: ((event: BrowserSpeechErrorEvent) => void) | null = null;
    onend: (() => void) | null = null;
    running = false;
    partial = "";

    constructor() {
      recognitions.push(this);
    }

    start() {
      this.running = true;
    }

    stop() {
      if (!this.running) return;
      if (this.partial) this.result(this.partial, true);
      this.end();
    }

    abort() {
      if (!this.running) return;
      this.onerror?.({ error: "aborted" });
      this.end();
    }

    result(transcript: string, isFinal: boolean) {
      this.partial = isFinal ? "" : transcript;
      this.onresult?.({ results: [Object.assign([{ transcript }], { isFinal })] });
    }

    error(error: string) {
      this.onerror?.({ error });
      this.end();
    }

    end() {
      this.running = false;
      this.onend?.();
    }
  }

  const latest = () => recognitions.at(-1);
  return {
    Recognition: FakeRecognition,
    recognitions,
    harness: {
      hear: (text: string, isFinal: boolean) => latest()?.result(text, isFinal),
      fail: (code: RecognizerError) => latest()?.error(browserErrors[code]),
      finish: () => latest()?.end(),
      locales: () => recognitions.map(({ lang }) => lang),
      listening: () =>
        recognitions.some(
          ({ running, onresult, onerror, onend }) => running || !!onresult || !!onerror || !!onend,
        ),
    },
  };
}

describe("browser speech recognition", () => {
  testSpeechRecognition(({ supported }) => {
    const browser = fakeBrowser();
    return {
      speech: createWebSpeech(supported ? { SpeechRecognition: browser.Recognition } : {}),
      ...browser.harness,
    };
  });
});

function listener() {
  const heard: unknown[] = [];
  return {
    heard,
    options: {
      language: "en" as const,
      onTranscript: (transcript: string, isFinal: boolean) => heard.push({ transcript, isFinal }),
      onError: (error: SpeechErrorCode) => heard.push({ error }),
      onEnd: () => heard.push("end"),
    },
  };
}

test("uses the prefixed webkitSpeechRecognition that Safari and Chrome ship", async () => {
  const browser = fakeBrowser();
  const speech = createWebSpeech({ webkitSpeechRecognition: browser.Recognition });
  expect(speech.isSupported()).toBe(true);
  await speech.listen(listener().options);
  expect(
    browser.recognitions.map(({ lang, continuous, interimResults, maxAlternatives }) => ({
      lang,
      continuous,
      interimResults,
      maxAlternatives,
    })),
  ).toEqual([{ lang: "en-US", continuous: false, interimResults: true, maxAlternatives: 1 }]);
});

test("treats a recognizer the browser blocked as a refused permission", async () => {
  const browser = fakeBrowser();
  const speech = createWebSpeech({ SpeechRecognition: browser.Recognition });
  const { heard, options } = listener();
  await speech.listen(options);
  browser.recognitions[0]?.error("service-not-allowed");
  expect(heard).toEqual([{ error: "permission_denied" }, "end"]);
});

test("ends without an error when the browser aborts on its own", async () => {
  const browser = fakeBrowser();
  const speech = createWebSpeech({ SpeechRecognition: browser.Recognition });
  const { heard, options } = listener();
  await speech.listen(options);
  browser.recognitions[0]?.abort();
  expect(heard).toEqual(["end"]);
  expect(browser.harness.listening()).toBe(false);
});

test("joins the words of every result the browser reports", async () => {
  const browser = fakeBrowser();
  const speech = createWebSpeech({ SpeechRecognition: browser.Recognition });
  const { heard, options } = listener();
  await speech.listen(options);
  browser.recognitions[0]?.onresult?.({
    results: [
      Object.assign([{ transcript: "milk" }], { isFinal: true }),
      Object.assign([{ transcript: " and eggs" }], { isFinal: false }),
    ],
  });
  expect(heard).toEqual([{ transcript: "milk and eggs", isFinal: false }]);
});

test("reports failed when the browser refuses to start", async () => {
  const speech = createWebSpeech({
    SpeechRecognition: class extends fakeBrowser().Recognition {
      override start() {
        throw new Error("InvalidStateError");
      }
    },
  });
  const { heard, options } = listener();
  await speech.listen(options);
  expect(heard).toEqual([{ error: "failed" }, "end"]);
});
