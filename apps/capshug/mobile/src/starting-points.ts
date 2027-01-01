import { CapshugApiError, type FirstMedicine, type FirstRunOnDevice } from "@capshug/client";
import type { ConnectedCapshugSandbox } from "@capshug/client/sandbox";
import { localDateOf, monthBefore, type CreateMedicine } from "@capshug/contracts";
import type { StartingPoints } from "@quintal/api/client/local";
import type { PhoneSetup } from "@quintal/phone/development";
import { accountStartingPoints } from "@quintal/subscriptions/client/starting-points";
import type { oldCapshugPhones } from "./features/import/fixtures.ts";

type Setup = PhoneSetup<ConnectedCapshugSandbox, FirstRunOnDevice, keyof typeof oldCapshugPhones>;
type FirstRunStep = Parameters<FirstRunOnDevice["onboarding"]["save"]>[0]["step"];

const minute = 60_000;
const day = 86_400_000;

const instant = (fromNow: number) => new Date(Date.now() + fromNow).toISOString();
const dateOf = (client: ConnectedCapshugSandbox, fromNow = 0) =>
  localDateOf(instant(fromNow), client.timeZone());

async function medicineNamed(client: ConnectedCapshugSandbox, name: string) {
  const found = (await client.listMedicines()).find((medicine) => medicine.name === name);
  if (!found) throw new Error(`The sample data has no ${name}.`);
  return found;
}

const page = (id: string) => `/(tabs)/(medicines)/medicines/${id}`;

const pageOf =
  (name: string) =>
  async ({ client }: Setup) =>
    page((await medicineNamed(client, name)).id);

const sheetOf =
  (name: string, sheet: "edit" | "pause" | "refill" | "stock" | "take" | "treatment-limit") =>
  async ({ client }: Setup) =>
    `/medicines/${(await medicineNamed(client, name)).id}/${sheet}`;

const screen = (path: string) => async () => path;

async function noMedicines(client: ConnectedCapshugSandbox) {
  for (const { id } of await client.listMedicines()) await client.deleteMedicine(id);
}

function oneAt(client: ConnectedCapshugSandbox, at: number, startsIn = 0): CreateMedicine {
  const time = new Date(at);
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  return {
    id: client.newId(),
    name: "Losartana",
    strength: "50 mg",
    form: "pill",
    color: "blue",
    boxSize: 30,
    stock: 30,
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: dateOf(client, startsIn),
        times: [
          { time: `${twoDigits(time.getHours())}:${twoDigits(time.getMinutes())}`, amount: 1 },
        ],
        every: 1,
        unit: "day",
      },
    ],
  };
}

const signedOut = ({ signOut }: Setup) => signOut();

async function atFirstRunStep({ client, firstRun }: Setup, step: FirstRunStep) {
  const medicine: FirstMedicine = oneAt(client, Date.now() + 60 * minute);
  await firstRun.firstMedicine.save(medicine);
  await firstRun.onboarding.save({
    step,
    answers: { trouble: ["forgetting", "stock"], found_us: ["friend_or_family"] },
  });
}

async function newAccount({ client }: Setup) {
  await noMedicines(client);
  await client.lapse({ hadPlan: false });
}

async function caringForMother({ client }: Setup) {
  const person = await client.createPerson({ id: client.newId(), name: "Mãe" });
  await client.createMedicine({
    ...oneAt(client, Date.now() + minute),
    name: "Sinvastatina",
    strength: "20 mg",
    color: "orange",
    personId: person.id,
  });
  return person.id;
}

export const startingPoints: StartingPoints<Setup> = {
  "first-run": {
    group: "First run and sign-in",
    label: "First run from the start",
    look: "Answer every question up to Create your account.",
    open: signedOut,
  },
  "first-run-plan": {
    group: "First run and sign-in",
    label: "First run, your plan is ready",
    look: "The plan shows Losartana and its next time. Go back and change an answer.",
    async open(setup) {
      await signedOut(setup);
      await atFirstRunStep(setup, "reveal");
    },
  },
  "first-run-account": {
    group: "First run and sign-in",
    label: "First run, create your account",
    look: "Try with the box unticked, with a new email, and with you@example.com, which is taken.",
    async open(setup) {
      await signedOut(setup);
      await atFirstRunStep(setup, "save_plan");
    },
  },
  "first-run-paywall": {
    group: "First run and sign-in",
    label: "First run, paywall",
    look: "Buying opens Today with the first run's Losartana.",
    async open(setup) {
      await newAccount(setup);
      await atFirstRunStep(setup, "paywall");
    },
  },
  "welcome-back": {
    group: "First run and sign-in",
    label: "Welcome back, from the old app",
    look: "Someone who updated from the old app and has no account yet.",
    async open(setup) {
      await setup.keepOldApp("everyday");
      await signedOut(setup);
    },
  },
  ...accountStartingPoints,
  "import-offer": {
    group: "Old app's medicines",
    label: "Bring in the old medicines",
    look: "Bring them in, or choose Not now and find Bring in under Preferences in Settings.",
    async open({ client, keepOldApp }) {
      await noMedicines(client);
      await keepOldApp("everyday");
    },
  },
  "import-old-pro": {
    group: "Old app's medicines",
    label: "Bring in the old medicines, with an old Pro",
    look: "After the import or Not now, it asks about Pro. Restore purchases finds it, then the reminders are set up.",
    async open({ client, keepOldApp, holdOldPurchase }) {
      await noMedicines(client);
      await keepOldApp("everyday");
      await holdOldPurchase();
    },
  },
  "import-untidy": {
    group: "Old app's medicines",
    label: "Bring in untidy medicines",
    look: "Before the import, it says what changes to fit and what stays behind.",
    async open({ client, keepOldApp }) {
      await noMedicines(client);
      await keepOldApp("untidy");
    },
  },
  "import-fails": {
    group: "Old app's medicines",
    label: "The import fails once",
    look: "The first try fails and says so. Try again brings everything in once.",
    async open({ client, keepOldApp }) {
      await noMedicines(client);
      await keepOldApp("everyday");
      client.failNext("importLegacyData", new TypeError("Network request failed"));
    },
  },
  paywall: {
    group: "Subscription",
    label: "New account at the paywall",
    look: "Buying a plan opens Add medicine by itself.",
    open: newAccount,
  },
  lapsed: {
    group: "Subscription",
    label: "The subscription ended",
    look: "Everything still reads. Take, Skip, adding and editing open the paywall.",
    async open({ client }) {
      await client.lapse();
    },
  },
  "restore-purchase": {
    group: "Subscription",
    label: "Restore an old purchase",
    look: "Restore purchases on the paywall finds it and opens Today.",
    async open({ client, holdOldPurchase }) {
      await noMedicines(client);
      await holdOldPurchase();
    },
  },
  today: {
    group: "Today",
    label: "A busy day",
    look: "Missed, late, due and later doses at once. Take, skip, snooze and undo.",
  },
  "today-one-dose": {
    group: "Today",
    label: "One dose due in a minute",
    look: "Taking it leaves the day done. Undo brings it back with its stock.",
    async open({ client }) {
      await noMedicines(client);
      await client.createMedicine(oneAt(client, Date.now() + minute));
    },
  },
  "today-nothing-due": {
    group: "Today",
    label: "Nothing to take today",
    look: "Today names the next dose, which is tomorrow.",
    async open({ client }) {
      await noMedicines(client);
      await client.createMedicine(oneAt(client, Date.now(), day));
    },
  },
  "today-empty": {
    group: "Today",
    label: "No medicines yet",
    look: "Subscribed, with nothing added. Check Medicines, History and Progress too.",
    open: ({ client }) => noMedicines(client),
  },
  "took-it": {
    group: "Today",
    label: "Took a missed dose",
    look: "Say when Atenolol was taken. A later time is refused. Before 3 am there's no missed dose.",
    async open({ client }) {
      const { id } = await medicineNamed(client, "Atenolol");
      const { missed } = await client.day(dateOf(client));
      const dose = missed.find(({ medicineId }) => medicineId === id);
      return dose && `/doses/${dose.id}/taken`;
    },
  },
  "take-when-needed": {
    group: "Today",
    label: "Take a when-needed medicine",
    look: "Say how many puffs of Aerolin. The field starts empty.",
    open: sheetOf("Aerolin", "take"),
  },
  medicines: {
    group: "Medicines",
    label: "All medicines",
    look: "One per state. Long press, ⋯ and swiping left hold the actions.",
    open: screen("/(tabs)/(medicines)/medicines"),
  },
  "medicine-page": {
    group: "Medicines",
    label: "A medicine's page",
    look: "Losartana, with 12 weeks of doses.",
    open: pageOf("Losartana"),
  },
  "archive-medicine": {
    group: "Medicines",
    label: "Archive or delete a medicine",
    look: "On Vitamina D, open ⋯. Archive moves it to Settings, Archived; Delete asks first.",
    open: pageOf("Vitamina D"),
  },
  "restore-medicine": {
    group: "Medicines",
    label: "Restore an archived medicine",
    look: "Vitamina D is archived. Restore puts it back in Medicines.",
    async open({ client }) {
      await client.archiveMedicine((await medicineNamed(client, "Vitamina D")).id);
      return "/account/archived";
    },
  },
  "pause-medicine": {
    group: "Medicines",
    label: "Pause until a date",
    look: "Pick when Vitamina D comes back. It starts on tomorrow at 08:00.",
    open: sheetOf("Vitamina D", "pause"),
  },
  "resume-medicine": {
    group: "Medicines",
    label: "Resume a paused medicine",
    look: "Clonazepam is paused. Resume is in ⋯.",
    open: pageOf("Clonazepam"),
  },
  "edit-medicine": {
    group: "Medicines",
    label: "Edit a medicine",
    look: "Change Metformina's times, then close without saving.",
    open: sheetOf("Metformina", "edit"),
  },
  "treatment-limit": {
    group: "Medicines",
    label: "Change when a treatment ends",
    look: "Amoxicilina ends in a week. × clears the day, and a past day is refused.",
    open: sheetOf("Amoxicilina", "treatment-limit"),
  },
  "finished-medicine": {
    group: "Medicines",
    label: "A finished treatment",
    look: "Prednisona ended today.",
    open: pageOf("Prednisona"),
  },
  refill: {
    group: "Stock",
    label: "Refill",
    look: "Metformina is running low. Add a box with and without a price.",
    open: sheetOf("Metformina", "refill"),
  },
  "correct-stock": {
    group: "Stock",
    label: "Correct the count",
    look: "The field starts with Metformina's count.",
    open: sheetOf("Metformina", "stock"),
  },
  "out-of-stock": {
    group: "Stock",
    label: "Out of stock",
    look: "Omeprazol has none left, and Refill is at hand.",
    open: pageOf("Omeprazol"),
  },
  "add-medicine": {
    group: "Add a medicine",
    label: "The three ways to add",
    look: "Photo, describe or by hand.",
    open: screen("/medicines/add"),
  },
  "add-by-photo": {
    group: "Add a medicine",
    label: "From a photo",
    look: "One medicine, then a prescription with three, then one with no dose or time.",
    open: screen("/medicines/add/photo"),
  },
  "add-by-chat": {
    group: "Add a medicine",
    label: "In the chat",
    look: "The microphone writes a sentence. Leave the times out to be asked for them.",
    open: screen("/medicines/add/describe"),
  },
  "add-by-hand": {
    group: "Add a medicine",
    label: "By hand",
    look: "Forms, units, every kind of schedule, and the message under each wrong field.",
    open: screen("/medicines/add/manual"),
  },
  "ai-permission": {
    group: "Add a medicine",
    label: "First time using AI",
    look: "Sending a message asks for permission. Not now sends nothing.",
    async open({ ai }) {
      await ai.setEnabled(true);
      return "/medicines/add/describe";
    },
  },
  "ai-off": {
    group: "Add a medicine",
    label: "AI features turned off",
    look: "Add medicine offers no photo or chat.",
    async open({ ai }) {
      await ai.setEnabled(false);
      return "/medicines/add";
    },
  },
  "ai-fails": {
    group: "Add a medicine",
    label: "The AI doesn't answer",
    look: "The message says so and keeps what was written. By hand still works.",
    async open({ client }) {
      await client.ai.breakDown(true);
      return "/medicines/add/describe";
    },
  },
  "ai-limit": {
    group: "Add a medicine",
    label: "The month's AI limit is used",
    look: "It says when the limit renews. By hand still works.",
    async open({ client }) {
      await client.limitAiTo(0);
      return "/medicines/add/describe";
    },
  },
  history: {
    group: "History and progress",
    label: "History",
    look: "Move between days. A refill shows on the day it was bought.",
    open: screen("/(tabs)/(history)/history"),
  },
  "edit-dose": {
    group: "History and progress",
    label: "Edit a past dose",
    look: "Yesterday's Losartana. Change the time, mark it skipped, or delete it.",
    async open({ client }) {
      const { id } = await medicineNamed(client, "Losartana");
      const yesterday = dateOf(client, -day);
      const { doses } = await client.history(yesterday);
      const dose = doses.find(({ medicineId }) => medicineId === id);
      if (!dose) throw new Error("The sample data has no dose yesterday.");
      return `/history/${yesterday}/doses/${dose.id}`;
    },
  },
  "edit-refill": {
    group: "History and progress",
    label: "Edit a refill",
    look: "Metformina's box, bought today for R$ 24,90. Change or delete it.",
    async open({ client }) {
      const { id } = await medicineNamed(client, "Metformina");
      await client.recordStock(id, {
        id: client.newId(),
        kind: "refill",
        quantity: 30,
        priceCents: 2490,
        currency: "BRL",
      });
      const today = dateOf(client);
      const [refill] = (await client.history(today)).refills;
      if (!refill) throw new Error("The refill isn't in today's history.");
      return `/history/${today}/refills/${refill.id}`;
    },
  },
  progress: {
    group: "History and progress",
    label: "Your rhythm and the report",
    look: "Open a chapter, the achievements and the charts, and share the report.",
    open: screen("/(tabs)/(reports)/reports"),
  },
  "month-summary": {
    group: "History and progress",
    label: "Last month's summary",
    look: "The numbers and the written sentences agree.",
    async open({ client }) {
      const lastMonth = monthBefore(dateOf(client, -day).slice(0, 7));
      return `/(tabs)/(reports)/rhythm/months/${lastMonth}`;
    },
  },
  "add-person": {
    group: "People",
    label: "Add someone you care for",
    look: "Name them, then add a medicine for them.",
    open: screen("/account/people/new"),
  },
  "two-people": {
    group: "People",
    label: "Today for two people",
    look: "Mãe's Sinvastatina is due in a minute beside yours. Choose one person, then everyone.",
    async open(setup) {
      await caringForMother(setup);
    },
  },
  "edit-person": {
    group: "People",
    label: "Rename or remove someone",
    look: "Removing Mãe asks first and takes Sinvastatina too.",
    open: async (setup) => `/account/people/${await caringForMother(setup)}`,
  },
  settings: {
    group: "Settings",
    label: "Settings",
    look: "Every row opens and comes back.",
    open: screen("/account"),
  },
  reminders: {
    group: "Settings",
    label: "Reminders",
    look: "The permission, with a way to turn it on, and the alert switches.",
    open: screen("/account/reminders"),
  },
  security: {
    group: "Settings",
    label: "Sign-in and security",
    look: "Password, two steps (authenticator-code prints the code), devices, and Delete account, which asks twice.",
    open: screen("/account/security"),
  },
  "history-doesnt-load": {
    group: "When something fails",
    label: "History doesn't load",
    look: "It says so, and Try again brings the day back.",
    async open({ client }) {
      client.failNext("history", new CapshugApiError(400, { error: "invalid_input" }));
      return "/(tabs)/(history)/history";
    },
  },
  "saving-fails": {
    group: "When something fails",
    label: "Saving a refill fails once",
    look: "The message shows above Save and keeps what was typed. Saving again works once.",
    async open(setup) {
      setup.client.failNext("recordStock", new CapshugApiError(400, { error: "invalid_input" }));
      return sheetOf("Metformina", "refill")(setup);
    },
  },
};
