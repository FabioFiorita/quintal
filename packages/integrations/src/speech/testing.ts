import { expect, test } from "vitest";
import type {
  ListenOptions,
  SpeechErrorCode,
  SpeechLanguage,
  SpeechRecognition,
} from "./speech.ts";

export type RecognizerError = Exclude<SpeechErrorCode, "not_supported">;

export interface SpeechHarness {
  readonly speech: SpeechRecognition;
  hear(text: string, isFinal: boolean): void;
  fail(code: RecognizerError): void;
  finish(): void;
  locales(): readonly string[];
  listening(): boolean;
}

type Heard = { transcript: string; isFinal: boolean } | { error: SpeechErrorCode } | "end";

function listener(language: SpeechLanguage = "en") {
  const heard: Heard[] = [];
  const options: ListenOptions = {
    language,
    onTranscript: (transcript, isFinal) => heard.push({ transcript, isFinal }),
    onError: (error) => heard.push({ error }),
    onEnd: () => heard.push("end"),
  };
  return { heard, options };
}

const prescription = "Losartana 50 mg, 1 comprimido às 8h e às 20h";

export function testSpeechRecognition(
  create: (options: { supported: boolean }) => SpeechHarness | Promise<SpeechHarness>,
) {
  test("listens in English or Brazilian Portuguese", async () => {
    const harness = await create({ supported: true });
    (await harness.speech.listen(listener("en").options)).cancel();
    (await harness.speech.listen(listener("pt-BR").options)).cancel();
    expect(harness.locales()).toEqual(["en-US", "pt-BR"]);
  });

  test("passes each partial transcript and then the final one", async () => {
    const harness = await create({ supported: true });
    const { heard, options } = listener("pt-BR");
    await harness.speech.listen(options);
    harness.hear("Losartana", false);
    harness.hear("Losartana 50 mg", false);
    harness.hear(prescription, true);
    harness.finish();
    expect(heard).toEqual([
      { transcript: "Losartana", isFinal: false },
      { transcript: "Losartana 50 mg", isFinal: false },
      { transcript: prescription, isFinal: true },
      "end",
    ]);
    expect(harness.listening()).toBe(false);
  });

  test("stop keeps what was heard as the final transcript", async () => {
    const harness = await create({ supported: true });
    const { heard, options } = listener();
    const session = await harness.speech.listen(options);
    harness.hear("milk", false);
    session.stop();
    await expect
      .poll(() => heard)
      .toEqual([
        { transcript: "milk", isFinal: false },
        { transcript: "milk", isFinal: true },
        "end",
      ]);
    expect(harness.listening()).toBe(false);
  });

  test("cancel ends without an error and ignores anything heard afterwards", async () => {
    const harness = await create({ supported: true });
    const { heard, options } = listener();
    const session = await harness.speech.listen(options);
    harness.hear("milk", false);
    session.cancel();
    harness.hear("milk and eggs", true);
    harness.finish();
    expect(heard).toEqual([{ transcript: "milk", isFinal: false }, "end"]);
    expect(harness.listening()).toBe(false);
  });

  test("a new session ends the one still listening", async () => {
    const harness = await create({ supported: true });
    const first = listener();
    const second = listener();
    await harness.speech.listen(first.options);
    await harness.speech.listen(second.options);
    harness.hear("milk", true);
    harness.finish();
    expect(first.heard).toEqual(["end"]);
    expect(second.heard).toEqual([{ transcript: "milk", isFinal: true }, "end"]);
    expect(harness.listening()).toBe(false);
  });
}
