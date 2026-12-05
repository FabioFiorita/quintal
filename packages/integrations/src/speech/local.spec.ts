import { describe, expect, test } from "vitest";
import { createLocalSpeech } from "./local.ts";
import type { SpeechErrorCode } from "./speech.ts";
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

function listener() {
  const heard: unknown[] = [];
  return {
    heard,
    options: {
      language: "pt-BR" as const,
      onTranscript: (transcript: string, isFinal: boolean) => heard.push({ transcript, isFinal }),
      onError: (error: SpeechErrorCode) => heard.push({ error }),
      onEnd: () => heard.push("end"),
    },
  };
}

test("a reply plays its words as partial transcripts, then the final one", async () => {
  const local = createLocalSpeech({
    reply: { transcript: "Losartana 50 mg, 1 comprimido às 8h e às 20h" },
  });
  const { heard, options } = listener();
  await local.speech.listen(options);
  await expect.poll(() => heard.at(-1)).toBe("end");
  expect(heard).toEqual([
    { transcript: "Losartana", isFinal: false },
    { transcript: "Losartana 50", isFinal: false },
    { transcript: "Losartana 50 mg,", isFinal: false },
    { transcript: "Losartana 50 mg, 1", isFinal: false },
    { transcript: "Losartana 50 mg, 1 comprimido", isFinal: false },
    { transcript: "Losartana 50 mg, 1 comprimido às", isFinal: false },
    { transcript: "Losartana 50 mg, 1 comprimido às 8h", isFinal: false },
    { transcript: "Losartana 50 mg, 1 comprimido às 8h e", isFinal: false },
    { transcript: "Losartana 50 mg, 1 comprimido às 8h e às", isFinal: false },
    { transcript: "Losartana 50 mg, 1 comprimido às 8h e às 20h", isFinal: false },
    { transcript: "Losartana 50 mg, 1 comprimido às 8h e às 20h", isFinal: true },
    "end",
  ]);
});

test("a reply can fail with an error code, and the reply and support can change", async () => {
  const local = createLocalSpeech({ reply: { error: "no_speech" } });
  const first = listener();
  await local.speech.listen(first.options);
  await expect.poll(() => first.heard).toEqual([{ error: "no_speech" }, "end"]);

  local.setReply({ transcript: "milk" });
  const second = listener();
  await local.speech.listen(second.options);
  await expect
    .poll(() => second.heard)
    .toEqual([
      { transcript: "milk", isFinal: false },
      { transcript: "milk", isFinal: true },
      "end",
    ]);

  local.setSupported(false);
  expect(local.speech.isSupported()).toBe(false);
  expect(local.read()).toEqual([
    { call: "listen", language: "pt-BR", locale: "pt-BR" },
    { call: "listen", language: "pt-BR", locale: "pt-BR" },
  ]);
});

test("records each listen, stop and cancel in order", async () => {
  const local = createLocalSpeech();
  (await local.speech.listen(listener().options)).stop();
  (await local.speech.listen({ ...listener().options, language: "en" })).cancel();
  expect(local.read()).toEqual([
    { call: "listen", language: "pt-BR", locale: "pt-BR" },
    { call: "stop" },
    { call: "listen", language: "en", locale: "en-US" },
    { call: "cancel" },
  ]);
});
