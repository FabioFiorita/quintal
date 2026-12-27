import type {
  ExpoSpeechRecognitionErrorCode,
  ExpoSpeechRecognitionOptions,
} from "expo-speech-recognition";
import { describe, expect, test, vi } from "vitest";
import { createExpoSpeech } from "./mobile.ts";
import type { SpeechErrorCode } from "./speech.ts";
import { testSpeechRecognition, type RecognizerError } from "./testing.ts";

const phone = vi.hoisted(() => {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const state = {
    available: true,
    onDevice: true,
    permission: "granted" as "granted" | "undetermined" | "denied" | "broken",
    asked: 0,
    running: false,
    partial: "",
    started: [] as ExpoSpeechRecognitionOptions[],
  };
  const emit = (name: string, event: unknown) => {
    for (const listener of listeners.get(name) ?? []) listener(event);
  };
  const end = () => {
    state.running = false;
    emit("end", null);
  };
  const result = (transcript: string, isFinal: boolean) => {
    state.partial = isFinal ? "" : transcript;
    emit("result", { isFinal, results: [{ transcript, confidence: -1, segments: [] }] });
  };
  return {
    state,
    module: {
      isRecognitionAvailable: () => state.available,
      supportsOnDeviceRecognition: () => state.onDevice,
      getPermissionsAsync: async () => {
        if (state.permission === "broken") throw new Error("No permission service");
        return { granted: state.permission === "granted" };
      },
      requestPermissionsAsync: async () => {
        state.asked += 1;
        if (state.permission === "undetermined") state.permission = "granted";
        return { granted: state.permission === "granted" };
      },
      addListener(name: string, listener: (event: unknown) => void) {
        const named = listeners.get(name) ?? new Set();
        named.add(listener);
        listeners.set(name, named);
        return { remove: () => named.delete(listener) };
      },
      start(options: ExpoSpeechRecognitionOptions) {
        state.started.push(options);
        state.running = true;
      },
      stop() {
        if (!state.running) return;
        if (state.partial) result(state.partial, true);
        end();
      },
      abort() {
        if (!state.running) return;
        emit("error", { error: "aborted", message: "" });
        end();
      },
    },
    reset(available: boolean) {
      listeners.clear();
      Object.assign(state, {
        available,
        onDevice: true,
        permission: "granted",
        asked: 0,
        running: false,
        partial: "",
        started: [],
      });
    },
    result,
    fail(error: ExpoSpeechRecognitionErrorCode) {
      emit("error", { error, message: "" });
      end();
    },
    end,
    listening: () => state.running || [...listeners.values()].some((named) => named.size > 0),
  };
});

vi.mock("expo-speech-recognition", () => ({ ExpoSpeechRecognitionModule: phone.module }));

const phoneErrors: Record<RecognizerError, ExpoSpeechRecognitionErrorCode> = {
  permission_denied: "not-allowed",
  no_speech: "no-speech",
  failed: "network",
};

describe("phone speech recognition", () => {
  testSpeechRecognition(({ supported }) => {
    phone.reset(supported);
    return {
      speech: createExpoSpeech(),
      hear: phone.result,
      fail: (code) => phone.fail(phoneErrors[code]),
      finish: phone.end,
      locales: () => phone.state.started.map(({ lang }) => lang ?? ""),
      listening: phone.listening,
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

test("listens at once, without asking, when the microphone is already allowed", async () => {
  phone.reset(true);
  const { heard, options } = listener();
  await createExpoSpeech().listen(options);
  expect(phone.state.asked).toBe(0);
  expect(phone.state.started).toHaveLength(1);
  expect(heard).toEqual([]);
});

test("the tap that allows the microphone ends quietly, and the next one listens", async () => {
  phone.reset(true);
  phone.state.permission = "undetermined";
  const speech = createExpoSpeech();
  const { heard, options } = listener();
  await speech.listen(options);
  expect(phone.state.asked).toBe(1);
  expect(heard).toEqual(["end"]);
  expect(phone.state.started).toEqual([]);
  expect(phone.listening()).toBe(false);

  await speech.listen(options);
  expect(phone.state.asked).toBe(1);
  expect(phone.state.started).toHaveLength(1);
});

test("asks for the microphone and doesn't listen when the person refuses", async () => {
  phone.reset(true);
  phone.state.permission = "denied";
  const { heard, options } = listener();
  await createExpoSpeech().listen(options);
  expect(heard).toEqual([{ error: "permission_denied" }, "end"]);
  expect(phone.state.started).toEqual([]);
  expect(phone.listening()).toBe(false);
});

test("reports failed when the phone can't ask for the microphone", async () => {
  phone.reset(true);
  phone.state.permission = "broken";
  const { heard, options } = listener();
  await createExpoSpeech().listen(options);
  expect(heard).toEqual([{ error: "failed" }, "end"]);
  expect(phone.state.started).toEqual([]);
});

test("keeps recognition on the phone when the phone can, and uses its recognizer otherwise", async () => {
  phone.reset(true);
  const speech = createExpoSpeech();
  (await speech.listen(listener().options)).cancel();
  phone.state.onDevice = false;
  (await speech.listen(listener().options)).cancel();
  expect(phone.state.started).toEqual([
    { lang: "pt-BR", interimResults: true, continuous: false, requiresOnDeviceRecognition: true },
    { lang: "pt-BR", interimResults: true, continuous: false, requiresOnDeviceRecognition: false },
  ]);
});
