import type { Item, ListDetail, ListKind, ListPreferences } from "@tastik/contracts";
import { itemPrices } from "@tastik/i18n";
import { describe, expect, test } from "vitest";
import { listAsMarkdown, type MarkdownWording } from "./markdown.ts";

const english: MarkdownWording = {
  stages: { todo: "To do", doing: "Doing", done: "Done" },
  tag: "Tag",
  total: "Total",
  number: (value) => new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(value),
  price: itemPrices("en"),
};

const portuguese: MarkdownWording = {
  stages: { todo: "A fazer", doing: "Fazendo", done: "Feito" },
  tag: "Etiqueta",
  total: "Total",
  number: (value) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value),
  price: itemPrices("pt-BR"),
};

const listId = "00000000-0000-4000-8000-000000000000";
const errands = { id: "00000000-0000-4000-8000-0000000000aa", name: "Errands" };
let made = 0;

type ItemFields = Partial<Omit<Item, "kind">> & { name: string } & (
    | { kind?: "simple"; done?: boolean }
    | { kind: "stepper"; done?: boolean; count: number }
    | { kind: "calculator"; done?: boolean; count?: number; amount: number }
    | { kind: "kanban"; stage: "todo" | "doing" | "done" }
  );

function item(fields: ItemFields): Item {
  made += 1;
  const at = new Date(Date.UTC(2026, 0, 1, 0, 0, made)).toISOString();
  const base = {
    id: `00000000-0000-4000-8000-${String(made).padStart(12, "0")}`,
    listId,
    notes: "",
    url: null,
    tagId: null,
    addedBy: null,
    version: 1,
    createdAt: at,
    updatedAt: at,
  };
  switch (fields.kind) {
    case "stepper":
      return { ...base, step: 1, done: false, ...fields };
    case "calculator":
      return { ...base, done: false, count: 1, ...fields };
    case "kanban":
      return { ...base, ...fields };
    default:
      return { ...base, done: false, ...fields, kind: "simple" };
  }
}

function list(
  kind: ListKind,
  items: Item[],
  options: { preferences?: Partial<ListPreferences>; showTotal?: boolean } = {},
): ListDetail {
  return {
    id: listId,
    name: "Weekend",
    kind,
    icon: "list",
    color: "stone",
    hideCheckboxes: false,
    showTotal: options.showTotal ?? kind === "calculator",
    role: "owner",
    shared: false,
    itemCount: items.length,
    doneCount: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    members: [],
    items,
    attachments: [],
    tags: [errands],
    preferences: {
      showCompleted: true,
      itemSort: { by: "manual", ascending: true },
      ...options.preferences,
    },
  };
}

describe("copying a list as Markdown", () => {
  test("a simple list writes the name as a heading and each item as a checkbox", () => {
    const simple = list("simple", [
      item({ name: "Passport" }),
      item({ name: "Charger", done: true }),
    ]);
    expect(listAsMarkdown(simple, english)).toBe(
      ["# Weekend", "", "- [ ] Passport", "- [x] Charger"].join("\n"),
    );
  });

  test("leaves out completed items when Show completed is off", () => {
    const simple = list(
      "simple",
      [item({ name: "Passport" }), item({ name: "Charger", done: true })],
      {
        preferences: { showCompleted: false },
      },
    );
    expect(listAsMarkdown(simple, english)).toBe(["# Weekend", "", "- [ ] Passport"].join("\n"));
  });

  test("a stepper list writes each count after the name", () => {
    const stepper = list("stepper", [
      item({ kind: "stepper", name: "Eggs", count: 12 }),
      item({ kind: "stepper", name: "Flour", count: 1.5, done: true }),
    ]);
    expect(listAsMarkdown(stepper, english)).toBe(
      ["# Weekend", "", "- [ ] Eggs: 12", "- [x] Flour: 1.5"].join("\n"),
    );
    expect(listAsMarkdown(stepper, portuguese)).toBe(
      ["# Weekend", "", "- [ ] Eggs: 12", "- [x] Flour: 1,5"].join("\n"),
    );
  });

  test("a kanban list groups cards under their stages and skips empty ones", () => {
    const kanban = list("kanban", [
      item({ kind: "kanban", name: "Order the sink", stage: "doing" }),
      item({ kind: "kanban", name: "Measure", stage: "done" }),
      item({ kind: "kanban", name: "Paint the ceiling", stage: "doing" }),
    ]);
    expect(listAsMarkdown(kanban, english)).toBe(
      [
        "# Weekend",
        "",
        "## Doing",
        "",
        "- [ ] Order the sink",
        "- [ ] Paint the ceiling",
        "",
        "## Done",
        "",
        "- [x] Measure",
      ].join("\n"),
    );
    expect(listAsMarkdown(kanban, portuguese)).toContain("## Fazendo");
    expect(listAsMarkdown(kanban, portuguese)).toContain("## Feito");
    const open = { ...kanban, preferences: { ...kanban.preferences, showCompleted: false } };
    expect(listAsMarkdown(open, portuguese)).toBe(
      ["# Weekend", "", "## Fazendo", "", "- [ ] Order the sink", "- [ ] Paint the ceiling"].join(
        "\n",
      ),
    );
  });

  test("writes the tag, notes and link as sub-bullets, keeping every line of the notes", () => {
    const simple = list("simple", [
      item({
        name: "Post office",
        tagId: errands.id,
        notes: "Stamps\r\n\nTwo envelopes  \n",
        url: "https://example.com/post",
      }),
      item({ name: "Bank", notes: "  " }),
    ]);
    expect(listAsMarkdown(simple, english)).toBe(
      [
        "# Weekend",
        "",
        "- [ ] Post office",
        "  - Tag: Errands",
        "  - Stamps",
        "",
        "    Two envelopes",
        "  - https://example.com/post",
        "- [ ] Bank",
      ].join("\n"),
    );
    expect(listAsMarkdown(simple, portuguese)).toContain("  - Etiqueta: Errands");
  });
});
