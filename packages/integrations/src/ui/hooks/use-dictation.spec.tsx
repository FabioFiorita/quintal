import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { createLocalSpeech } from "../../speech/local.ts";
import type { SpeechRecognition } from "../../speech/speech.ts";
import { useDictation } from "./use-dictation.ts";

function askingForTheMicrophone(speech: SpeechRecognition) {
  const answers: (() => void)[] = [];
  const asking: SpeechRecognition = {
    isSupported: () => speech.isSupported(),
    listen: async (options) => {
      await new Promise<void>((resolve) => answers.push(resolve));
      return speech.listen(options);
    },
  };
  return { asking, allow: () => answers.shift()?.() };
}

function Dictating({ speech, heard }: { speech: SpeechRecognition; heard: string[] }) {
  const dictation = useDictation(speech, "en");
  return (
    <>
      <output>{dictation.listening ? "Listening" : "Quiet"}</output>
      <p>{dictation.problem ?? "No problem"}</p>
      <button
        type="button"
        onClick={() =>
          dictation.start(
            "Oat ",
            (text) => heard.push(text),
            (text) => heard.push(`finished: ${text}`),
          )
        }
      >
        Start
      </button>
      <button type="button" onClick={() => dictation.stop()}>
        Stop
      </button>
      <button type="button" onClick={() => dictation.cancel()}>
        Cancel
      </button>
    </>
  );
}

describe("dictating while the phone still asks for the microphone", () => {
  const { render } = useScreenRoot();
  const press = (name: string) => page.getByRole("button", { name }).click();
  const status = () => expect.element(page.getByRole("status"));

  function show() {
    const local = createLocalSpeech();
    const { asking, allow } = askingForTheMicrophone(local.speech);
    const heard: string[] = [];
    render(<Dictating speech={asking} heard={heard} />);
    return { local, allow, heard };
  }

  test("Cancel stops listening at once and leaves the microphone off once the phone allows it", async () => {
    const { local, allow, heard } = show();
    await press("Start");
    await status().toHaveTextContent("Listening");
    await press("Cancel");
    await status().toHaveTextContent("Quiet");
    allow();
    await expect.poll(() => local.read().at(-1)).toEqual({ call: "cancel" });
    expect(local.listening()).toBe(false);
    expect(heard).toEqual([]);
  });

  test("Stop ends the dictation as soon as it opens", async () => {
    const { local, allow, heard } = show();
    await press("Start");
    await press("Stop");
    allow();
    await status().toHaveTextContent("Quiet");
    expect(local.read().at(-1)).toEqual({ call: "stop" });
    expect(heard).toEqual([]);
  });

  test("a cancelled start doesn't end the one after it", async () => {
    const { local, allow, heard } = show();
    await press("Start");
    await press("Cancel");
    await press("Start");
    allow();
    await expect.poll(() => local.read().at(-1)).toEqual({ call: "cancel" });
    await status().toHaveTextContent("Listening");
    allow();
    await expect.poll(() => local.listening()).toBe(true);
    local.hear("milk", true);
    local.finish();
    await status().toHaveTextContent("Quiet");
    expect(heard).toEqual(["Oat milk", "finished: Oat milk"]);
  });
});

describe("a dictation that heard nothing", () => {
  const { render } = useScreenRoot();
  const press = (name: string) => page.getByRole("button", { name }).click();
  const problem = page.getByRole("paragraph");

  afterEach(() => vi.useRealTimers());

  async function hearNothing() {
    const local = createLocalSpeech();
    render(<Dictating speech={local.speech} heard={[]} />);
    await press("Start");
    await expect.poll(() => local.listening()).toBe(true);
    local.fail("no_speech");
    await expect.element(problem).toHaveTextContent("no_speech");
  }

  test("Cancel clears the message at once", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    await hearNothing();
    await press("Cancel");
    await expect.element(problem).toHaveTextContent("No problem");
  });

  test("the message goes away by itself after five seconds", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    await hearNothing();
    vi.advanceTimersByTime(4999);
    await expect.element(problem).toHaveTextContent("no_speech");
    vi.advanceTimersByTime(1);
    await expect.element(problem).toHaveTextContent("No problem");
  });
});
