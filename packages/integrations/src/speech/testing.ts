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
  test("says whether the device can recognize speech, so screens can hide the mic", async () => {
    expect((await create({ supported: true })).speech.isSupported()).toBe(true);
    expect((await create({ supported: false })).speech.isSupported()).toBe(false);
  });

  test("ends at once with not_supported where there is no speech recognition", async () => {
    const harness = await create({ supported: false });
    const { heard, options } = listener();
    await harness.speech.listen(options);
    expect(heard).toEqual([{ error: "not_supported" }, "end"]);
    expect(harness.locales()).toEqual([]);
    expect(harness.listening()).toBe(false);
  });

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

  for (const code of ["permission_denied", "no_speech", "failed"] as const) {
    test(`reports ${code} once and ends`, async () => {
      const harness = await create({ supported: true });
      const { heard, options } = listener();
      await harness.speech.listen(options);
      harness.fail(code);
      expect(heard).toEqual([{ error: code }, "end"]);
      expect(harness.listening()).toBe(false);
    });
  }

  test("stop and cancel are safe to call again, and the session ends once", async () => {
    const harness = await create({ supported: true });
    const { heard, options } = listener();
    const session = await harness.speech.listen(options);
    session.stop();
    session.stop();
    session.cancel();
    await expect.poll(() => heard).toEqual(["end"]);
    session.cancel();
    session.stop();
    expect(heard).toEqual(["end"]);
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
