import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { ImportReport, ImportScreenState } from "../client/offer.ts";
import { ImportScreen, type ImportSent, type ImportWords } from "./import-screen.tsx";

const words: ImportWords = {
  offerTitle: "Bring your notes in",
  offerBody: "We found notes from the old app on this phone.",
  bringIn: "Bring them in",
  notNow: "Not now",
  bringing: "Bringing your notes in",
  bringingBody: "This takes a few seconds.",
  doneTitle: "Your notes are in your account",
  doneBody: "The old app's copy stays on this phone.",
  failedTitle: "Your notes didn't come in",
  failedBody: "Nothing changed. Try again when you're online.",
  tryAgain: "Try again",
  continue: "Continue",
  waitingTitle: "Your notes are safe on this phone",
  waitingBody: "A coming update brings them in.",
  receiptTitle: "This account already has your old notes",
  receiptBody: (day) => `They came in on ${day}. You can import once into this account.`,
  adjusted: (count) => `${count} changed to fit.`,
  leftBehind: (count) => `${count} couldn't come in.`,
  olderLater: "Older notes you left to move later come in with a coming update.",
};

const sent: ImportSent = {
  counts: [{ label: "Notes", value: "3" }],
  importedOn: "December 7",
  alreadyImported: false,
};

const button = (name: string) => page.getByRole("button", { name, exact: true });
const pinnedButton = (name: string) =>
  page.getByTestId("keyboard-sticky").getByRole("button", { name, exact: true });
const heading = () => page.getByRole("heading").first();

describe("bringing the old app's data in on the phone", () => {
  const { render } = useScreenRoot();

  function show({
    state = "offer",
    report,
    answers = [sent],
    olderLater,
  }: {
    state?: ImportScreenState;
    report?: ImportReport;
    answers?: (ImportSent | Promise<ImportSent> | "fails")[];
    olderLater?: boolean;
  } = {}) {
    const calls = { sends: 0, notNow: 0, done: 0, failed: 0 };
    render(
      <ImportScreen
        state={state}
        words={words}
        summary={[{ label: "Notes", value: "3" }]}
        report={report}
        olderLater={olderLater}
        receipt={{ counts: [{ label: "Notes", value: "3" }], importedOn: "December 1" }}
        send={async () => {
          const answer = answers[calls.sends] ?? sent;
          calls.sends += 1;
          if (answer === "fails") throw new Error("offline");
          return answer;
        }}
        onNotNow={() => (calls.notNow += 1)}
        onDone={() => (calls.done += 1)}
        events={{ onFailed: () => (calls.failed += 1) }}
      />,
    );
    return calls;
  }

  test("offers what this phone holds, sends it, and shows what arrived", async () => {
    const calls = show({ report: { adjusted: 2, leftBehind: 0 } });
    await expect.element(heading()).toHaveTextContent("Bring your notes in");
    await expect.element(page.getByText("2 changed to fit.")).toBeVisible();
    await expect.element(pinnedButton("Bring them in")).toBeVisible();
    await button("Bring them in").click();
    await expect.element(heading()).toHaveTextContent("Your notes are in your account");
    await expect.element(page.getByText("2 changed to fit.")).toBeVisible();
    await expect.element(page.getByText("couldn't come in")).not.toBeInTheDocument();
    await button("Continue").click();
    expect(calls).toMatchObject({ sends: 1, done: 1 });
  });

  test("while it sends, it says what is coming in and how far it is", async () => {
    const { promise, resolve } = Promise.withResolvers<ImportSent>();
    show({ answers: [promise] });
    await button("Bring them in").click();
    await expect
      .element(page.getByRole("progressbar", { name: "Bringing your notes in" }))
      .toBeInTheDocument();
    await expect.element(page.getByText("This takes a few seconds.")).toBeVisible();
    await expect.element(page.getByText("Notes", { exact: true })).toBeVisible();
    resolve(sent);
    await expect.element(heading()).toHaveTextContent("Your notes are in your account");
  });

  test("a failed send can be tried again, and the second try lands", async () => {
    const calls = show({ answers: ["fails", sent] });
    await button("Bring them in").click();
    await expect.element(heading()).toHaveTextContent("Your notes didn't come in");
    await button("Try again").click();
    await expect.element(heading()).toHaveTextContent("Your notes are in your account");
    expect(calls).toMatchObject({ sends: 2, failed: 1 });
  });

  test("Not now leaves without sending, from the offer or after a failure", async () => {
    const calls = show({ answers: ["fails"] });
    await pinnedButton("Not now").click();
    expect(calls).toMatchObject({ sends: 0, notNow: 1 });
    await button("Bring them in").click();
    await pinnedButton("Not now").click();
    expect(calls).toMatchObject({ sends: 1, notNow: 2 });
  });

  test("says older data comes later only to people who still have some", async () => {
    show({ olderLater: true });
    const later = page.getByText(
      "Older notes you left to move later come in with a coming update.",
    );
    await expect.element(later).toBeVisible();
    await button("Bring them in").click();
    await expect.element(heading()).toHaveTextContent("Your notes are in your account");
    await expect.element(later).toBeVisible();
  });

  test("an account that already imported shows the first receipt, sent or opened", async () => {
    show({ state: "receipt" });
    await expect.element(heading()).toHaveTextContent("This account already has your old notes");
    await expect
      .element(page.getByText("They came in on December 1. You can import once into this account."))
      .toBeVisible();
    await expect.element(button("Bring them in")).not.toBeInTheDocument();
  });

  test("sending into an account that imported meanwhile shows that import's receipt", async () => {
    show({ answers: [{ ...sent, alreadyImported: true, importedOn: "December 1" }] });
    await button("Bring them in").click();
    await expect.element(heading()).toHaveTextContent("This account already has your old notes");
  });

  test("data that can't come in yet is said to be safe, with nothing to send", async () => {
    const calls = show({ state: "waiting" });
    await expect.element(heading()).toHaveTextContent("Your notes are safe on this phone");
    await expect.element(button("Bring them in")).not.toBeInTheDocument();
    await button("Continue").click();
    expect(calls).toMatchObject({ sends: 0, done: 1 });
  });
});
