import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { createLocalSpeech, type LocalSpeechOptions } from "../../speech/local.ts";
import type { SpeechRecognition } from "../../speech/speech.ts";
import { useMessage } from "./use-message.ts";

function Writing({ speech, sent }: { speech: SpeechRecognition; sent: string[] }) {
  const message = useMessage({
    speech,
    language: "en",
    limit: 20,
    problemText: (code) => `Problem: ${code}`,
  });
  return (
    <>
      <input
        aria-label="Message"
        value={message.text}
        onChange={(event) => message.type(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          const taken = message.take();
          if (taken !== "") sent.push(`${message.spoken ? "spoken" : "typed"}: ${taken}`);
        }}
      />
      <button type="button" onClick={message.listen}>
        Speak
      </button>
      <output>{message.problem}</output>
    </>
  );
}

describe("writing a message", () => {
  const { render } = useScreenRoot();
  const field = () => page.getByRole("textbox", { name: "Message" });
  const speak = () => page.getByRole("button", { name: "Speak" }).click();

  function show(options?: LocalSpeechOptions) {
    const local = createLocalSpeech(options);
    const sent: string[] = [];
    render(<Writing speech={local.speech} sent={sent} />);
    return { local, sent };
  }

  function enter(times = 1) {
    const element = field().element();
    for (let pressed = 0; pressed < times; pressed += 1) {
      element.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    }
  }

  test("a keyboard that sends Enter twice sends one message and empties the field", async () => {
    const { sent } = show();
    await field().fill(" Oat milk ");
    enter(2);
    await expect.element(field()).toHaveValue("");
    expect(sent).toEqual(["typed: Oat milk"]);

    await field().fill("Bread");
    enter(2);
    await expect.element(field()).toHaveValue("");
    expect(sent).toEqual(["typed: Oat milk", "typed: Bread"]);
  });

  test("adds what was heard after what was typed, and the next message starts as typed", async () => {
    const { local, sent } = show();
    await field().fill("Oat ");
    await speak();
    await expect.poll(() => local.listening()).toBe(true);
    local.hear("milk", false);
    await expect.element(field()).toHaveValue("Oat milk");
    local.hear("milk and eggs", true);
    local.finish();
    await expect.element(field()).toHaveValue("Oat milk and eggs");
    enter(2);
    await expect.element(field()).toHaveValue("");
    await field().fill("Bread");
    enter();
    expect(sent).toEqual(["spoken: Oat milk and eggs", "typed: Bread"]);
  });

  test("words typed after clearing what was heard count as typed", async () => {
    const { sent } = show({ reply: { transcript: "milk" } });
    await speak();
    await expect.element(field()).toHaveValue("milk");
    await field().fill("");
    await field().fill("Bread");
    enter();
    expect(sent).toEqual(["typed: Bread"]);
  });

  test("keeps typed and spoken words within the limit", async () => {
    const { local } = show();
    await field().fill("a".repeat(25));
    await expect.element(field()).toHaveValue("a".repeat(20));
    await field().fill("a".repeat(15));
    await speak();
    await expect.poll(() => local.listening()).toBe(true);
    local.hear("bbbbbbbb", true);
    await expect.element(field()).toHaveValue(`${"a".repeat(15)} bbbb`);
  });

  test("says why it couldn't listen in the app's words, until the person types", async () => {
    show({ reply: { error: "permission_denied" } });
    await speak();
    const problem = page.getByRole("status");
    await expect.element(problem).toHaveTextContent("Problem: permission_denied");
    await field().fill("Bread");
    await expect.element(problem).toBeEmptyDOMElement();
  });

  test("sending what was typed clears why it couldn't listen", async () => {
    const { sent } = show({ reply: { error: "permission_denied" } });
    await field().fill("Bread");
    await speak();
    const problem = page.getByRole("status");
    await expect.element(problem).toHaveTextContent("Problem: permission_denied");
    enter();
    await expect.element(problem).toBeEmptyDOMElement();
    expect(sent).toEqual(["typed: Bread"]);
  });
});
