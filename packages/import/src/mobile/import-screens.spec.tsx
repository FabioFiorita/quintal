import { memoryStorage } from "@quintal/api/client/local";
import { createLocalAnalytics } from "@quintal/integrations/analytics/local";
import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { Icon } from "@quintal/ui/mobile";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { foundOldData, importOnDevice, noOldDatabase, type FoundOldData } from "../client/index.ts";
import { importEventSchemas } from "../contracts/index.ts";
import { importWording } from "../locales/index.ts";
import { importScreens } from "./index.ts";

const ofEachApp = {
  "import.adjusted": "{{number}} changed to fit.",
  "import.adjustedOne": "1 changed to fit.",
  "import.bringIn": "Bring them in",
  "import.bringing": "Bringing your notes in",
  "import.doneBody": "The old app's copy stays on this phone.",
  "import.doneTitle": "Your notes are in your account",
  "import.failedBody": "Nothing changed. Try again when you're online.",
  "import.failedTitle": "Your notes didn't come in",
  "import.leftBehind": "{{number}} couldn't come in.",
  "import.leftBehindOne": "1 couldn't come in.",
  "import.offerBody": "We found notes from the old app on this phone.",
  "import.offerTitle": "Bring your notes in",
  "import.receiptBody": "They came in on {{date}}. You can import once into this account.",
  "import.receiptTitle": "This account already has your old notes",
  "import.row": "Bring in your notes",
  "import.rowDetail": "Notes from before the update.",
  "import.rowImported": "Notes brought in",
  "import.willAdjust": "{{number}} will change to fit.",
  "import.willAdjustOne": "1 will change to fit.",
  "import.willLeaveBehind": "{{number}} won't come in.",
  "import.willLeaveBehindOne": "1 won't come in.",
  "onboarding.back": "Back",
  "onboarding.position": "Step {{position}} of {{total}}",
  "onboarding.signIn": "I already have an account",
  "welcomeBack.accountLead": "Then bring your notes in.",
  "welcomeBack.lead": "Your notes are on this phone.",
  "welcomeBack.new1Detail": "On every phone.",
  "welcomeBack.new1Title": "Sync",
  "welcomeBack.new2Detail": "Say it and it's written.",
  "welcomeBack.new2Title": "Dictation",
  "welcomeBack.new3Detail": "Everything in one file.",
  "welcomeBack.new3Title": "Export",
  "welcomeBack.noteOrigin": "I wrote the first version for myself.",
  "welcomeBack.proNote": "Pro still counts.",
  "welcomeBack.whatsNewLead": "An account keeps your notes in sync.",
};
const wording = importWording("Example");
const { render } = useScreenRoot({
  en: { ...wording.en, ...ofEachApp },
  "pt-BR": { ...wording["pt-BR"], ...ofEachApp },
});

type OldNotes = FoundOldData<{ notes: string[] }, { notes: number }>;

const heldBack = noOldDatabase(true);
const ready = foundOldData("current", {
  payload: { notes: ["Milk", "Bread", "Eggs"] },
  summary: { notes: 1200 },
  report: { adjusted: 2, leftBehind: 0 },
  empty: false,
  olderStoreHasData: false,
});

function open(
  screen: "ImportScreen" | "ImportSection" | "WelcomeBack",
  { found = ready, answers = [] }: { found?: OldNotes; answers?: ("already" | "fails")[] } = {},
) {
  const events = createLocalAnalytics(importEventSchemas);
  const importDevice = importOnDevice(memoryStorage(), "example");
  const received = { importedAt: "2026-12-07T12:00:00.000Z", notesCount: 3 };
  const sent: string[][] = [];
  const continued: string[][] = [];
  let receipt: typeof received | null = null;
  const screens = importScreens({
    product: {
      useSession: () => ({ data: { account: { id: "someone" } }, isPending: false }),
      refusal: () => undefined,
    },
    useIntegrations: () => ({
      analytics: events.analytics,
      reporting: { report: () => {} },
      oldAppData: { read: async () => ({}), settings: async () => null },
      importDevice,
    }),
    useOldApp: () => ({
      find: async () => found,
      receipt: { queryKey: ["receipt"], queryFn: async () => receipt },
      send: {
        mutationFn: async ({ notes }: { notes: string[] }) => {
          const answer = answers.shift();
          if (answer === "fails") throw new TypeError("Network request failed");
          sent.push(notes);
          receipt = received;
          return { ...received, alreadyImported: answer === "already" };
        },
      },
      counts: ({ notes }) => [{ label: "Notes", value: notes }],
      received: ({ notesCount }) => ({ notes: notesCount }),
      later: {
        title: "Your notes are safe on this phone",
        body: "A coming update brings them in.",
        row: "Notes for a coming update",
        rowDetail: "Safe on this phone.",
        welcomeLead: "Your notes wait on this phone.",
        accountLead: "Your notes come in later.",
        olderLater: "Older notes come in with a coming update.",
      },
    }),
    useAfterSending: () => ({ onContinue: ({ notes }) => continued.push(notes) }),
  });
  const { ImportScreen, ImportSection, WelcomeBack } = screens;
  render(
    <QueryClientProvider client={new QueryClient()}>
      {screen === "ImportScreen" ? <ImportScreen /> : null}
      {screen === "ImportSection" ? <ImportSection /> : null}
      {screen === "WelcomeBack" ? (
        <WelcomeBack
          scene={<Icon name="file" size={20} />}
          newIcons={["sync", "mic", "file"]}
          Account={({ mode }) => <Icon name={mode === "signUp" ? "account" : "check"} size={20} />}
        />
      ) : null}
    </QueryClientProvider>,
  );
  return { sent, continued, events: events.read, answer: () => importDevice.answer("someone") };
}

const button = (name: string) => page.getByRole("button", { name, exact: true });
const pinnedButton = (name: string) =>
  page.getByTestId("keyboard-sticky").getByRole("button", { name, exact: true });
const heading = () => page.getByRole("heading").first();

describe("bringing the old app's data in on the phone", () => {
  test("offers what this phone holds, sends it, and shows what arrived", async () => {
    const { sent, continued, events } = open("ImportScreen");
    await expect.element(heading()).toHaveTextContent("Bring your notes in");
    await expect.element(page.getByText("1,200")).toBeVisible();
    await expect.element(page.getByText("2 will change to fit.")).toBeVisible();
    await pinnedButton("Bring them in").click();
    await expect.element(heading()).toHaveTextContent("Your notes are in your account");
    await expect.element(page.getByText("2 changed to fit.")).toBeVisible();
    await expect.element(page.getByText("couldn't come in")).not.toBeInTheDocument();
    expect(continued).toEqual([]);
    await button("Continue").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect({ sent, continued }).toEqual({
      sent: [["Milk", "Bread", "Eggs"]],
      continued: [["Milk", "Bread", "Eggs"]],
    });
    expect(events().slice(-1)).toEqual([
      {
        event: "import_completed",
        properties: { already_imported: false, adjusted: 2, left_behind: 0 },
      },
    ]);
  });

  test("an account that already imported shows its receipt, with nothing said to have changed", async () => {
    open("ImportScreen", { answers: ["already"] });
    await button("Bring them in").click();
    await expect.element(heading()).toHaveTextContent("This account already has your old notes");
    await expect.element(page.getByText(/They came in on December 7, 2026/)).toBeVisible();
    await expect.element(page.getByText("2 changed to fit.")).not.toBeInTheDocument();
  });

  test("a failed send can be tried again, and the second try lands", async () => {
    const { sent, events } = open("ImportScreen", { answers: ["fails"] });
    await button("Bring them in").click();
    await expect.element(heading()).toHaveTextContent("Your notes didn't come in");
    expect(sent).toEqual([]);
    expect(events().slice(-1)).toEqual([
      { event: "import_failed", properties: { code: "unreachable" } },
    ]);
    await button("Try again").click();
    await expect.element(heading()).toHaveTextContent("Your notes are in your account");
  });

  test.each([
    { found: ready, leave: "Not now" },
    { found: heldBack, leave: "Continue" },
  ])("$leave leaves without sending, and keeps the data for later", async ({ found, leave }) => {
    const { sent, answer } = open("ImportScreen", { found });
    await pinnedButton(leave).click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect({ sent, answer: await answer() }).toEqual({ sent: [], answer: "not-now" });
  });

  test.each([
    { under: "import", leaves: ["dismiss all", "/"] },
    { under: "account", leaves: ["back"] },
  ])("one Not now leaves an import opened over $under", async ({ under, leaves }) => {
    setRouterHistory({ canGoBack: true, below: under });
    open("ImportScreen", { found: ready });
    await pinnedButton("Not now").click();
    await expect.poll(routerNavigations).toEqual(leaves);
  });
});

test("Settings offers the import, and only says so when the data has to wait", async () => {
  open("ImportSection");
  await page.getByRole("button", { name: /Bring in your notes/ }).click();
  expect(routerNavigations()).toEqual(["/import"]);

  open("ImportSection", { found: heldBack });
  await expect.element(page.getByText("Notes for a coming update")).toBeVisible();
  await expect.element(page.getByRole("button")).not.toBeInTheDocument();
});

test("the welcome says whether the data comes in now or later", async () => {
  open("WelcomeBack");
  await expect.element(page.getByText("Your notes are on this phone.")).toBeVisible();

  open("WelcomeBack", { found: heldBack });
  await expect.element(page.getByText("Your notes wait on this phone.")).toBeVisible();
  await button("See what changed").click();
  await button("Continue to account").click();
  await expect.element(page.getByText("Your notes come in later.")).toBeVisible();
});
