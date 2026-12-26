import type { AiChoiceOnDevice } from "@quintal/ai/client";
import type { StartingPoints } from "@quintal/api/client/local";
import { accountStartingPoints } from "@quintal/subscriptions/client/starting-points";
import type { ListSeed, LocalTastikClient } from "./features/lists/adapters/local.ts";
import type { FirstRunOnDevice } from "./index.ts";
import { TastikContractError } from "./product.ts";

interface Setup {
  readonly client: LocalTastikClient;
  readonly firstRun: FirstRunOnDevice;
  readonly ai: AiChoiceOnDevice;
  readonly signOut: () => Promise<void>;
}
type FirstRunStep = Parameters<FirstRunOnDevice["onboarding"]["save"]>[0]["step"];

export const sampleLists: readonly ListSeed[] = [
  {
    name: "Lisbon trip",
    icon: "luggage",
    color: "sky",
    kind: "simple",
    items: [
      { name: "Passport", done: true },
      { name: "Light jacket" },
      { name: "Walking shoes" },
      { name: "Charger" },
    ],
  },
  {
    name: "Groceries",
    icon: "cart",
    color: "green",
    kind: "stepper",
    items: [
      { name: "Lemons", count: 3 },
      { name: "Oat milk", count: 2 },
      { name: "Eggs", count: 12, step: 6 },
    ],
  },
  {
    name: "Trip costs",
    icon: "plane",
    color: "amber",
    kind: "calculator",
    items: [
      { name: "Flat, 3 nights", amount: 420 },
      { name: "Train from the airport", amount: 18.5 },
      { name: "Museum refund", amount: -12 },
    ],
  },
  {
    name: "Kitchen",
    icon: "house",
    color: "orange",
    kind: "kanban",
    items: [
      { name: "Order the sink", stage: "doing" },
      { name: "Paint the ceiling" },
      { name: "Measure the window" },
      { name: "Pick the tiles", stage: "done" },
    ],
  },
  {
    name: "Weekend",
    icon: "star",
    color: "violet",
    kind: "multi",
    showTotal: true,
    items: [
      { name: "Book the table", kind: "simple" },
      { name: "Guests", kind: "stepper", count: 4 },
      { name: "Wine", kind: "calculator", amount: 60 },
      { name: "Fix the bike", kind: "kanban", stage: "doing" },
    ],
  },
];

const screen = (path: string) => async () => path;

async function listNamed(client: LocalTastikClient, name: string) {
  const found = (await client.listLists()).find((list) => list.name === name);
  if (!found) throw new Error(`The sample data has no ${name}.`);
  return client.getList(found.id);
}

const listOf =
  (name: string, sheet = "") =>
  async ({ client }: Setup) =>
    `/lists/${(await listNamed(client, name)).id}${sheet}`;

async function itemNamed(client: LocalTastikClient, listName: string, name: string) {
  const list = await listNamed(client, listName);
  const item = list.items.find((one) => one.name === name);
  if (!item) throw new Error(`${listName} has no ${name}.`);
  return { listId: list.id, item, path: `/lists/${list.id}/items/${item.id}` };
}

export async function deleteLists({ client }: Pick<Setup, "client">) {
  for (const { id } of await client.listLists()) await client.deleteList(id);
}

export const signedOut = ({ signOut }: Pick<Setup, "signOut">) => signOut();

async function atFirstRunStep({ firstRun }: Setup, step: FirstRunStep) {
  await firstRun.onboarding.save({
    step,
    answers: {
      lists_most: ["groceries"],
      shares_with: ["household"],
      gets_in_way: ["scattered", "forgetting"],
      found_us: ["friend_or_family"],
    },
  });
}

export async function forgetFirstRun({ onboarding, starterList }: FirstRunOnDevice) {
  await Promise.all([onboarding.forget(), starterList.forget()]);
}

async function newAccount(setup: Setup) {
  await deleteLists(setup);
  setup.client.lapse();
}

async function bia(client: LocalTastikClient) {
  const friend = client.anotherPerson("bia@example.com");
  await friend.changeName({ name: "Bia" });
  return friend;
}

async function invitedByBia(client: LocalTastikClient) {
  const friend = await bia(client);
  const list = await friend.createList({
    id: client.newId(),
    name: "Beach house",
    icon: "house",
    color: "teal",
    kind: "simple",
  });
  for (const name of ["Sunscreen", "Speaker", "Beach towels"]) {
    await friend.createItem(list.id, { id: client.newId(), name });
  }
  const invitation = await friend.invite(list.id, { email: "you@example.com" });
  return { list, invitation };
}

const draft = (
  name: string,
  fields: { count?: number; amount?: number; notes?: string; tag?: string } = {},
) => ({
  name,
  kind: null,
  count: null,
  amount: null,
  stage: null,
  notes: null,
  url: null,
  tag: null,
  ...fields,
});

export const startingPoints = {
  "first-run": {
    group: "First run and sign-in",
    label: "First run from the start",
    look: "Answer every question up to Save my list.",
    open: signedOut,
  },
  "first-run-list": {
    group: "First run and sign-in",
    label: "First run, your list is ready",
    look: "The list follows the answers. Go back and change one.",
    async open(setup) {
      await signedOut(setup);
      await atFirstRunStep(setup, "starter_list");
    },
  },
  "first-run-account": {
    group: "First run and sign-in",
    label: "First run, create your account",
    look: "Try with a new email, and with you@example.com, which is taken.",
    async open(setup) {
      await signedOut(setup);
      await atFirstRunStep(setup, "save_list");
    },
  },
  "first-run-paywall": {
    group: "First run and sign-in",
    label: "First run, paywall",
    look: "Buying opens the first run's Groceries.",
    async open(setup) {
      await newAccount(setup);
      await setup.firstRun.starterList.save({
        id: setup.client.newId(),
        name: "Groceries",
        icon: "cart",
        color: "green",
        kind: "stepper",
        items: [
          { name: "Milk", count: 2 },
          { name: "Bread", count: 1 },
        ],
      });
      await atFirstRunStep(setup, "paywall");
    },
  },
  ...accountStartingPoints,
  paywall: {
    group: "Subscription",
    label: "New account at the paywall",
    look: "Buying a plan opens the empty Lists.",
    open: newAccount,
  },
  lapsed: {
    group: "Subscription",
    label: "The subscription ended",
    look: "Lists still read, sort and show completed. Adding or ticking opens the paywall.",
    async open({ client }) {
      client.lapse();
    },
  },
  lists: {
    group: "Lists",
    label: "All lists",
    look: "One list of each kind. Sort, duplicate, edit and delete from ⋯ on a list.",
  },
  "lists-empty": {
    group: "Lists",
    label: "No lists yet",
    look: "Subscribed, with nothing made. Make the first list from here.",
    open: deleteLists,
  },
  "new-list": {
    group: "Lists",
    label: "New list",
    look: "Name it, pick each kind, an icon and a color. Create without a name.",
    open: screen("/new-list"),
  },
  "describe-list": {
    group: "Lists",
    label: "Describe a list",
    look: "In New list, send any two messages: it drafts Beach weekend, then adds to it.",
    async open({ client }) {
      const list = {
        name: "Beach weekend",
        kind: "simple",
        icon: "luggage",
        items: [draft("Sunscreen"), draft("Swimsuit"), draft("Towels"), draft("Hat")],
      };
      client.ai.answer(
        { list, reply: "How many days?", suggestions: ["Two days", "A week"] },
        {
          list: { ...list, items: [...list.items, draft("Pajamas")] },
          reply: "I added pajamas.",
          suggestions: [],
        },
      );
      return "/new-list";
    },
  },
  "edit-list": {
    group: "Lists",
    label: "Edit a list",
    look: "On Kitchen, change the kind in Edit list: the cards become ticks and come back.",
    open: listOf("Kitchen", "/edit"),
  },
  "missing-list": {
    group: "Lists",
    label: "A list that's gone",
    look: "It says so and leads back to the lists.",
    open: screen("/lists/00000000-0000-4000-8000-000000000000"),
  },
  search: {
    group: "Lists",
    label: "Search",
    look: "Search for milk, kitchen, and something that isn't there.",
    open: screen("/search"),
  },
  "simple-list": {
    group: "Items",
    label: "A simple list",
    look: "Add, tick, drag, and delete with undo in Lisbon trip.",
    open: listOf("Lisbon trip"),
  },
  "stepper-list": {
    group: "Items",
    label: "A list with counts",
    look: "Eggs go six at a time in Groceries.",
    open: listOf("Groceries"),
  },
  "calculator-list": {
    group: "Items",
    label: "A list that adds up",
    look: "Trip costs adds up to 426.50, with a refund.",
    open: listOf("Trip costs"),
  },
  "kanban-list": {
    group: "Items",
    label: "A board",
    look: "Move Kitchen's cards by dragging and by the circle.",
    open: listOf("Kitchen"),
  },
  "multi-list": {
    group: "Items",
    label: "A list of every kind of item",
    look: "Weekend mixes a tick, a count, an amount and a stage, with a total.",
    open: listOf("Weekend"),
  },
  "completed-items": {
    group: "Items",
    label: "Everything is ticked",
    look: "In Lisbon trip, hide completed, show it, untick all and delete completed.",
    async open(setup) {
      const { id, items } = await listNamed(setup.client, "Lisbon trip");
      for (const item of items) await setup.client.updateItem(id, item.id, { done: true });
      return `/lists/${id}`;
    },
  },
  "long-list": {
    group: "Items",
    label: "A long list",
    look: "300 items. Scroll, add at the end, and drag from top to bottom.",
    async open({ client }) {
      const { id } = await client.createList({
        id: client.newId(),
        name: "Collection",
        icon: "book",
        color: "red",
        kind: "simple",
      });
      for (let number = 1; number <= 300; number += 1) {
        await client.createItem(id, { id: client.newId(), name: `Book ${number}` });
      }
      return `/lists/${id}`;
    },
  },
  "edit-item": {
    group: "Items",
    label: "Edit an item",
    look: "Groceries' Oat milk has notes, a link and a file. Leave without saving.",
    async open({ client }) {
      const { listId, item, path } = await itemNamed(client, "Groceries", "Oat milk");
      await client.updateItem(listId, item.id, {
        version: item.version,
        notes: "The one without sugar.",
        url: "https://example.com/oat-milk",
      });
      await client.addAttachment(listId, item.id, {
        id: client.newId(),
        name: "label.txt",
        file: new Blob(["Oats, water, salt."], { type: "text/plain" }),
      });
      return path;
    },
  },
  tags: {
    group: "Items",
    label: "Tags",
    look: "Groceries has Fridge, on two items, and Market. Filter, rename and delete them.",
    async open({ client }) {
      const { id, items } = await listNamed(client, "Groceries");
      const fridge = await client.createTag(id, { id: client.newId(), name: "Fridge" });
      await client.createTag(id, { id: client.newId(), name: "Market" });
      for (const item of items.slice(1)) {
        await client.updateItem(id, item.id, { version: item.version, tagId: fridge.id });
      }
      return `/lists/${id}`;
    },
  },
  "add-with-ai": {
    group: "AI features",
    label: "Organize what you typed",
    look: "In Groceries, write a sentence and tap Organize. It always finds milk, eggs and coffee.",
    async open(setup) {
      setup.client.ai.answer({
        items: [
          draft("Milk", { notes: "For the weekend" }),
          draft("Eggs", { count: 12 }),
          draft("Coffee"),
        ],
      });
      return listOf("Groceries")(setup);
    },
  },
  "organize-list": {
    group: "AI features",
    label: "Organize a messy list",
    look: "In Errands, Organize shortens two items and leaves Milk alone. Then undo.",
    async open({ client }) {
      const { id } = await client.createList({
        id: client.newId(),
        name: "Errands",
        icon: "list",
        color: "blue",
        kind: "simple",
      });
      for (const name of [
        "Call Maria about the vet, she's at the new clinic on Main Street",
        "Milk",
        "Change the kitchen lamp before the family comes on Saturday",
      ]) {
        await client.createItem(id, { id: client.newId(), name });
      }
      client.ai.answer({
        items: [
          { item: 1, title: "Call Maria", tag: null },
          { item: 2, title: "Change the kitchen lamp", tag: null },
        ],
      });
      return `/lists/${id}/organize`;
    },
  },
  "ai-permission": {
    group: "AI features",
    label: "First time using AI",
    look: "In New list, sending a message asks for permission. Not now sends nothing.",
    async open({ ai }) {
      await ai.setEnabled(true);
      return "/new-list";
    },
  },
  "ai-off": {
    group: "AI features",
    label: "AI features turned off",
    look: "New list only asks for a name, and no list offers Organize.",
    async open({ ai }) {
      await ai.setEnabled(false);
      return "/new-list";
    },
  },
  "ai-fails": {
    group: "AI features",
    label: "The AI doesn't answer",
    look: "In New list, the message says so and keeps what was written. Name it still works.",
    async open({ client }) {
      client.ai.unreachable = true;
      return "/new-list";
    },
  },
  "ai-limit": {
    group: "AI features",
    label: "The month's AI limit is used",
    look: "In New list, sending a message says when the limit renews.",
    async open({ client }) {
      client.useUpAi();
      return "/new-list";
    },
  },
  share: {
    group: "Sharing",
    label: "Share a list",
    look: "Share Groceries: a name is asked first. Then invite, and cancel the invitation.",
    open: listOf("Groceries", "/members"),
  },
  "shared-list": {
    group: "Sharing",
    label: "A list you share",
    look: "Bia edits Groceries with you and caio@example.com hasn't answered. Remove, stop sharing.",
    async open({ client }) {
      const friend = await bia(client);
      const { id } = await listNamed(client, "Groceries");
      await client.changeName({ name: "Ana" });
      const invitation = await client.invite(id, { email: "bia@example.com" });
      await friend.acceptInvitation(invitation.id);
      await friend.createItem(id, { id: client.newId(), name: "Bananas", count: 6 });
      await client.invite(id, { email: "caio@example.com" });
      return `/lists/${id}/members`;
    },
  },
  invited: {
    group: "Sharing",
    label: "Someone invited you",
    look: "Bia's Beach house waits in Lists. Accept it, or decline it.",
    async open({ client }) {
      await invitedByBia(client);
    },
  },
  "shared-with-you": {
    group: "Sharing",
    label: "A list shared with you",
    look: "You can edit Bia's Beach house, but not invite or delete it. Leave it.",
    async open({ client }) {
      const { list, invitation } = await invitedByBia(client);
      await client.acceptInvitation(invitation.id);
      return `/lists/${list.id}`;
    },
  },
  settings: {
    group: "Settings",
    label: "Settings",
    look: "Every row opens and comes back.",
    open: screen("/account"),
  },
  security: {
    group: "Settings",
    label: "Sign-in and security",
    look: "Password, two steps (code 123456), devices, and Delete account, which asks first.",
    open: screen("/account/security"),
  },
  assistants: {
    group: "Settings",
    label: "Connected AI assistants",
    look: "In Settings, one assistant can read and change lists. Disconnect it.",
    async open({ client }) {
      await client.approveOAuthConsent(assistantAsking(client), "read write");
      return "/account/assistants";
    },
  },
  "adding-fails": {
    group: "When something fails",
    label: "Adding an item fails once",
    look: "In Lisbon trip, the first item added says it wasn't saved. Try again adds it once.",
    async open(setup) {
      setup.client.failNext("createItem", new TastikContractError(400, "Starting point"));
      return listOf("Lisbon trip")(setup);
    },
  },
} satisfies StartingPoints<Setup>;

function assistantAsking(client: LocalTastikClient) {
  const redirectUri = "https://assistant.example/callback";
  return {
    response_type: "code",
    client_id: client.registerAssistant({ clientName: "Home assistant", redirectUri }),
    redirect_uri: redirectUri,
    code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    code_challenge_method: "S256",
    scope: "read write",
    state: "starting-point",
    resource: client.mcpUrl,
  } as const;
}

export const webStartingPoints: StartingPoints<Setup> = {
  ...startingPoints,
  "allow-assistant": {
    group: "Settings",
    label: "An AI assistant asks to connect",
    look: "Only read, or read and change. Allow and Cancel both leave for assistant.example.",
    async open({ client }) {
      return `/connect?${new URLSearchParams(assistantAsking(client))}`;
    },
  },
};
