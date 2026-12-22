import { itemsToOrganize, organizedItems, textToOrganize, type Item } from "@tastik/contracts";
import { describe, expect, test } from "vitest";

const item = (fields: Partial<Item>) =>
  ({
    id: "item",
    version: 1,
    kind: "simple",
    done: false,
    notes: "",
    url: null,
    tagId: null,
    ...fields,
  }) as Item;

function organized(fields: Partial<Item>, title: string | null) {
  const answer = { items: [{ item: 1, title, tag: null }] };
  const { changes } = organizedItems([[item(fields)]], [answer], () => undefined);
  if (!changes[0]) return undefined;
  const { id: _id, version: _version, ...edit } = changes[0].edit;
  return edit;
}

const wordsOf = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

describe("an organized item", () => {
  test.each<[string, string | null, object | undefined]>([
    [
      "comprar tinta branca, a mesma marca da última vez, 3,6 litros",
      "comprar tinta branca",
      { name: "Comprar tinta branca", notes: "a mesma marca da última vez, 3,6 litros" },
    ],
    [
      "for the party on Saturday buy a big cake",
      "Big cake",
      { name: "Big cake", notes: "for the party on Saturday buy a big cake" },
    ],
    [
      "Paint the bedroom wall blue",
      "Paint the bedroom",
      { name: "Paint the bedroom", notes: "wall blue" },
    ],
    [
      "Rent - 1,200 due to the landlord",
      "Rent",
      { name: "Rent", notes: "1,200 due to the landlord" },
    ],
    [
      "Set the fridge to -5 degrees",
      "Set the fridge to",
      { name: "Set the fridge to", notes: "-5 degrees" },
    ],
    [
      "wifi password for the beach house: sunny2024",
      "wifi password",
      { name: "Wifi password", notes: "for the beach house: sunny2024" },
    ],
    [
      "sunny2024 is the wifi password",
      "sunny2024",
      { name: "sunny2024", notes: "is the wifi password" },
    ],
    [
      "learn .NET basics before the course",
      "learn",
      { name: "Learn", notes: ".NET basics before the course" },
    ],
    [
      "ligar pra Maria...falar do veterinário amanhã",
      "ligar pra Maria",
      { name: "Ligar pra Maria", notes: "falar do veterinário amanhã" },
    ],
    [
      "find a donor O- for the hospital",
      "find a donor O-",
      { name: "Find a donor O-", notes: "for the hospital" },
    ],
    [
      "find a donor O- for the hospital",
      "find a donor O",
      { name: "Find a donor O", notes: "find a donor O- for the hospital" },
    ],
    ["abcDef is the wifi password", "abcDef", { name: "abcDef", notes: "is the wifi password" }],
    ["Call the painter back tomorrow", "Call Call the painter", undefined],
    ["Buy 5 boxes of tea bags", "Buy 5% boxes", undefined],
    ["Call the painter back tomorrow", "Call the paint", undefined],
    ["Call the painter back tomorrow", "Call the painter back tomorrow", undefined],
    ["Call the painter back tomorrow", " … ", undefined],
    ["Call the painter back tomorrow", "Call the painter 🎨", undefined],
    ["Call the painter back tomorrow", null, undefined],
    ["Whole milk", "Milk", undefined],
    [
      "Read https://example.com/a_(b), before Monday",
      null,
      { name: "Read, before Monday", url: "https://example.com/a_(b)" },
    ],
    [
      'Buy "Dune" "Emma" .5 kg, foo() https://example.com/?q=[a].',
      null,
      { name: 'Buy "Dune" "Emma" .5 kg, foo().', url: "https://example.com/?q=[a]" },
    ],
    [
      "Watch the film (https://example.com/film) tonight",
      null,
      { name: "Watch the film tonight", url: "https://example.com/film" },
    ],
    [
      'Hose 6" https://example.com/hose "Acme" (see "https://example.com/b")',
      null,
      {
        name: 'Hose 6" "Acme" (see "https://example.com/b")',
        url: "https://example.com/hose",
      },
    ],
    [
      'Buy O- (see "https://example.com/a"), then call',
      null,
      { name: "Buy O- (see), then call", url: "https://example.com/a" },
    ],
    ["https://example.com/only", null, undefined],
    ["Look at https://example.com/very-long…", null, undefined],
    [
      "Read https://a.example.com and https://b.example.com",
      null,
      { name: "Read and https://b.example.com", url: "https://a.example.com" },
    ],
  ])("%j titled %j", (name, title, edit) => {
    expect(organized({ name }, title)).toEqual(edit);
  });

  test("keeps a link that isn't the one the item already has", () => {
    const name = "Compare with https://b.example.com before buying it";
    expect(organized({ name, url: "https://a.example.com" }, "Compare with")).toEqual({
      name: "Compare with",
      notes: "https://b.example.com before buying it",
    });
  });

  test("doesn't repeat a cut name whose full text is already in the notes", () => {
    const notes = "Call Maria about the vet and the new clinic";
    expect(organized({ name: "Call Maria about the vet and…", notes }, "Call Maria")).toEqual({
      name: "Call Maria",
    });
  });

  test("keeps its name when the notes have no room", () => {
    const name = "Call Maria about the vet";
    expect(organized({ name, notes: "x".repeat(9_990) }, "Call Maria")).toBeUndefined();
  });

  test("never loses or gains a word, whatever title comes back", () => {
    const words = ["Buy", "3,6", "l", "paint,", "not", "-", "d'água", "(blue)", "R$", "1.200,50"];
    const link = "https://example.com/x?y=1.";
    let seed = 7;
    const next = (limit: number) => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed % limit;
    };
    for (let run = 0; run < 4_000; run++) {
      const all = Array.from({ length: 1 + next(12) }, () => words[next(words.length)]!);
      if (next(3) === 0) all.splice(next(all.length + 1), 0, link);
      const name = all.join(" ");
      const start = next(3) === 0 ? next(all.length) : 0;
      const title = all.slice(start, start + 1 + next(all.length)).join(" ");
      const notes = next(2) === 0 ? "" : "Kept as it was";
      const before = { name, notes, url: null };
      const after = { ...before, ...organized(before, title) };
      const text = (entry: typeof before | typeof after) =>
        new Set(wordsOf(`${entry.name} ${entry.notes} ${entry.url ?? ""}`));
      expect(text(after), `${name} | ${title}`).toEqual(text(before));
      expect(after.notes.endsWith(notes)).toBe(true);
      const written = `${name} ${notes}`;
      for (const kept of after.notes.match(/[\p{L}\p{N}]+/gu) ?? [])
        expect(written).toContain(kept);
    }
  });
});

test.each([
  [
    "Compare https://a.example.com with https://b.example.com/x?y=1 today",
    null,
    "Compare with today",
  ],
  ["Compare https://a.example.com", "https://b.example.com", "Compare"],
  ["Look at https://example.com/very-long…", null, "Look at"],
  ["Order at www.example.com or example.com/shop", null, "Order at or"],
  ["Clinic vet.com?token=abc or vet.com:8443/a or пример.рф/путь", null, "Clinic or or"],
  ["Milk 3.50/kg and/or 2.5 l", null, "Milk 3.50/kg and/or 2.5 l"],
])("no link in %j is ever sent", (name, url, sent) => {
  expect(textToOrganize({ name, url })).toBe(sent);
});

test("a name that is only a link has nothing to organize", () => {
  const items = [item({ name: "https://example.com/only" })];
  expect(itemsToOrganize({ items, tags: ["tag"] })).toEqual([]);
});

test("only unfinished items that need it are organized, unless one item was chosen", () => {
  const items = [
    item({ id: "fine", name: "Whole milk" }),
    item({ id: "long", name: "Call Maria about the vet" }),
    item({ id: "link", name: "Read https://example.com" }),
    item({ id: "ticked", name: "Call João about the car", done: true }),
    item({ id: "card", kind: "kanban", stage: "done", name: "Call Bia about the boat" }),
  ];
  const ids = (tags: unknown[], chosen?: Parameters<typeof itemsToOrganize>[1]) =>
    itemsToOrganize({ items, tags }, chosen).map(({ id }) => id);
  expect(ids([])).toEqual(["long", "link"]);
  expect(ids(["tag"])).toEqual(["fine", "long", "link"]);
  expect(ids([], { scope: "list", itemIds: ["link", "ticked"] })).toEqual(["link"]);
  expect(ids([], { scope: "item", itemId: "ticked" })).toEqual(["ticked"]);
});
