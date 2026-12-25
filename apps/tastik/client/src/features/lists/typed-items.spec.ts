import type { ListKind, NewItem } from "@tastik/contracts";
import { describe, expect, test } from "vitest";
import { typedItems, typedText, worthOrganizing } from "./typed-items.ts";

const read = (text: string, kind: ListKind) =>
  typedItems(text, kind).map(
    ({ name, count, amount }) =>
      `${name}${count ? ` ×${count}` : ""}${amount ? ` =${amount}` : ""}`,
  );

describe("what someone typed becomes items", () => {
  test.each<[string, string[]]>([
    ["milk", ["milk"]],
    ["Milk, 6 eggs, 2 breads", ["Milk", "Eggs ×6", "Breads ×2"]],
    ["Milk, six eggs and two loaves of bread", ["Milk", "Eggs ×6", "Loaves of bread ×2"]],
    ["pão, leite e café", ["Pão", "Leite", "Café"]],
    ["Leite, uma dúzia de ovos, meia dúzia de pães", ["Leite", "Ovos ×12", "Pães ×6"]],
    ["salt and pepper", ["salt and pepper"]],
    ["arroz e feijão", ["arroz e feijão"]],
    ["2 kg rice, 500 g butter, oranges x4", ["2 kg rice", "500 g butter", "Oranges ×4"]],
    ["iPhone cable, batteries", ["iPhone cable", "Batteries"]],
    ["- eggs\n- ham, sliced\n3. cheese", ["Eggs", "Ham, sliced", "Cheese"]],
    ["Milk, ", ["Milk"]],
    [" , ", []],
  ])("in a list with quantities: %j", (text, items) => {
    expect(read(text, "stepper")).toEqual(items);
  });

  test.each<[string, string[]]>([
    ["Lunch 45, Uber 23.50, coffee 8", ["Lunch =45", "Uber =23.5", "Coffee =8"]],
    ["Almoço 45, Uber 23,50, café 8", ["Almoço =45", "Uber =23.5", "Café =8"]],
    ["R$ 12,90 sorvete; táxi: 30", ["Sorvete =12.9", "Táxi =30"]],
    ["lunch was 45 and 2 coffees 9", ["Lunch =45", "2 coffees =9"]],
    ["Hotel 1,200.00", ["Hotel =1200"]],
    ["Aluguel 1.200", ["Aluguel =1200"]],
    ["Saffron 0,125", ["Saffron =0.125"]],
    ["Refund -12.30", ["Refund =-12.3"]],
    ["Reembolso −12,30", ["Reembolso =-12.3"]],
    ["coffee 3 x 5.90, tea 2x4", ["Coffee ×3 =5.9", "Tea ×2 =4"]],
    ["carne 0,5 x 39,90; 3 × R$ 5,90 café", ["Carne ×0.5 =39.9", "Café ×3 =5.9"]],
    ["2 coffees", ["2 coffees"]],
    ["45", ["45"]],
  ])("in a list with prices: %j", (text, items) => {
    expect(read(text, "calculator")).toEqual(items);
  });

  test.each<[string, ListKind, string[]]>([
    ["Pay rent, buy a gift and call Ana", "simple", ["Pay rent", "Buy a gift", "Call Ana"]],
    ["Meet Ana between 5 and 6 pm", "simple", ["Meet Ana between 5 and 6 pm"]],
    ["6 eggs", "simple", ["6 eggs"]],
    ["https://example.com/a,b and more", "kanban", ["https://example.com/a,b and more"]],
    ["Milk, 2 coffees, coffee 8.90", "multi", ["Milk", "Coffees ×2", "Coffee =8.9"]],
    ["Route 66", "multi", ["Route 66"]],
  ])("%j in a %s list", (text, kind, items) => {
    expect(read(text, kind)).toEqual(items);
  });

  test("text longer than a name keeps all its words in the notes", () => {
    const long = "word ".repeat(40).trim();
    const [item] = typedItems(long, "simple");
    expect(item?.name.length).toBeLessThanOrEqual(120);
    expect(item?.notes).toBe(long);
  });
});

describe("organized items are written back as text", () => {
  const items: NewItem[] = [
    { name: "Milk", kind: "stepper", count: 1 },
    { name: "Eggs", kind: "stepper", count: 6, notes: "Free range", tagId: "dairy" },
  ];

  test.each<[ListKind, "." | ",", NewItem[], string]>([
    ["stepper", ".", items, "Milk, 6 Eggs"],
    ["calculator", ",", [{ name: "Uber", kind: "calculator", amount: 23.5 }], "Uber 23,50"],
    ["multi", ".", [{ name: "Coffee", kind: "calculator", amount: 9 }], "Coffee 9.00"],
    [
      "calculator",
      ",",
      [{ name: "Carne", kind: "calculator", count: 1.5, amount: 39.9 }],
      "Carne 1,5 x 39,90",
    ],
    ["stepper", ".", [{ name: "7 Up", kind: "stepper", count: 2 }], "2 7 Up"],
    [
      "simple",
      ".",
      [
        { name: "Ham, sliced", kind: "simple" },
        { name: "Bread", kind: "simple" },
      ],
      "Ham, sliced\nBread",
    ],
  ])("in a %s list", (kind, mark, organized, text) => {
    expect(typedText(organized, kind, mark)).toBe(text);
    expect(read(text, kind)).toEqual(
      organized.map(
        ({ name, count, amount }) =>
          `${name}${count && (count > 1 || kind === "multi") ? ` ×${count}` : ""}${amount ? ` =${amount}` : ""}`,
      ),
    );
  });

  test("correcting the text keeps each item's notes and tag", () => {
    expect(typedItems("Milk, 8 eggs", "stepper", items)[1]).toEqual({
      name: "Eggs",
      kind: "stepper",
      count: 8,
      notes: "Free range",
      tagId: "dairy",
    });
    expect(typedItems("Milk, 8 large eggs", "stepper", items)[1]).toMatchObject({
      name: "Large eggs",
      notes: "Free range",
    });
  });
});

test.each<[string, ListKind, boolean]>([
  ["Milk, 6 eggs, 2 breads", "stepper", false],
  ["I need butter twelve bananas and some coffee", "stepper", true],
  ["butter twelve bananas", "stepper", true],
  ["I need milk twelve eggs please", "multi", true],
  ["lunch was 45 taxi 23.50 and museum 18", "calculator", true],
  ["Buy a gift for Ana", "simple", false],
  ["wash the car and book the dentist and return the books", "simple", true],
])("%j is worth organizing in a %s list: %s", (text, kind, worth) => {
  expect(worthOrganizing(typedItems(text, kind), kind)).toBe(worth);
});
