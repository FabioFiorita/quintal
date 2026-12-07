import type { CreateStarterList } from "@tastik/contracts";
import { translator } from "@tastik/i18n";
import { beforeEach, describe, expect, test } from "vitest";
import { starterListWords } from "../../onboarding/copy.ts";
import { starterList, starterLists, type StarterListName } from "../../onboarding/flow.ts";
import {
  draftFromAnswers,
  draftToSave,
  itemAdded,
  itemRemoved,
  itemRenamed,
} from "../../onboarding/starter-list-draft.ts";
import type { TastikClient } from "../../../client.ts";
import type { TastikClientSources } from "./local.ts";
import { rejectsWith, testLimits } from "./testing.ts";

export interface StarterListSetup {
  device(): Promise<TastikClient>;
  anotherDevice(): Promise<TastikClient>;
  lapse(client: TastikClient): Promise<void>;
}

export function testStarterList(
  name: string,
  freshSetup: (sources: TastikClientSources) => StarterListSetup | Promise<StarterListSetup>,
) {
  describe(name, () => {
    const start = "2026-01-15T10:00:00.000Z";
    let setup: StarterListSetup;
    let phone: TastikClient;

    beforeEach(async () => {
      let sequence = 0;
      setup = await freshSetup({
        limits: testLimits,
        now: () => start,
        newId: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`,
      });
      phone = await setup.device();
    });

    function groceries(client: TastikClient): CreateStarterList {
      return {
        id: client.newId(),
        name: "Groceries",
        kind: "stepper",
        icon: "cart",
        color: "green",
        items: [
          { name: "Milk", count: 2 },
          { name: "Bread", count: 1 },
          { name: "Oat milk", count: 3 },
        ],
      };
    }

    test("makes the starter list with its items, in order and with their counts", async () => {
      const list = await phone.createStarterList(groceries(phone));
      expect(list).toMatchObject({
        name: "Groceries",
        kind: "stepper",
        icon: "cart",
        color: "green",
        role: "owner",
        itemCount: 3,
      });
      expect(
        list.items.map((item) => ({ name: item.name, count: "count" in item ? item.count : null })),
      ).toEqual([
        { name: "Milk", count: 2 },
        { name: "Bread", count: 1 },
        { name: "Oat milk", count: 3 },
      ]);
      expect(await phone.getList(list.id)).toEqual(list);
    });

    test("sending the same starter list again returns the list made first, and makes no second one", async () => {
      const request = groceries(phone);
      const first = await phone.createStarterList(request);
      const again = await phone.createStarterList(request);
      expect(again).toEqual(first);
      expect(await phone.listLists()).toHaveLength(1);
    });

    test("a second device's starter list returns the list the first device made", async () => {
      const computer = await setup.anotherDevice();
      const first = await phone.createStarterList(groceries(phone));
      const second = await computer.createStarterList({
        ...groceries(computer),
        name: "Packing",
        kind: "simple",
        items: [{ name: "Passport" }],
      });
      expect(second.id).toBe(first.id);
      expect(second.items.map((item) => item.name)).toEqual(["Milk", "Bread", "Oat milk"]);
      expect(await computer.listLists()).toHaveLength(1);
    });

    test("two devices finishing at the same moment make one starter list", async () => {
      const computer = await setup.anotherDevice();
      const [fromPhone, fromComputer] = await Promise.all([
        phone.createStarterList(groceries(phone)),
        computer.createStarterList({
          ...groceries(computer),
          name: "Packing",
          kind: "simple",
          items: [{ name: "Passport" }],
        }),
      ]);
      expect(fromComputer.id).toBe(fromPhone.id);
      expect(await phone.listLists()).toHaveLength(1);
    });

    test("a starter list whose items don't fit its kind is refused, and the account can still make one", async () => {
      await rejectsWith(
        phone.createStarterList({ ...groceries(phone), kind: "simple" }),
        400,
        "invalid_input",
      );
      await rejectsWith(
        phone.createStarterList({
          ...groceries(phone),
          items: [{ name: "Passport", kind: "simple" }],
        }),
        400,
        "item_kind_not_allowed",
      );
      expect(await phone.listLists()).toEqual([]);
      expect((await phone.createStarterList(groceries(phone))).itemCount).toBe(3);
    });

    test.each(Object.keys(starterLists) as StarterListName[])(
      "the first run's %s list, with an item renamed, one removed and one added, is one the account makes",
      async (name) => {
        let draft = draftFromAnswers(
          starterList({ lists_most: [name], shares_with: ["just_me"] }),
          starterListWords(translator("en")),
          phone.newId(),
        );
        const [first, second] = draft.items;
        draft = itemRemoved(itemRenamed(draft, first!.key, "Renamed"), second!.key);
        draft = itemAdded(draft);
        draft = itemRenamed(draft, draft.items.at(-1)!.key, "Added");
        const request = draftToSave(draft)!;
        const list = await phone.createStarterList(request);
        expect(list.kind).toBe(starterLists[name].kind);
        expect(list.items.map((item) => item.name)).toEqual(request.items.map((item) => item.name));
      },
    );

    test("a starter list deleted after it was made isn't made again", async () => {
      const list = await phone.createStarterList(groceries(phone));
      await phone.deleteList(list.id);
      await rejectsWith(phone.createStarterList(groceries(phone)), 409, "starter_list_made");
      expect(await phone.listLists()).toEqual([]);
    });

    test("a list id another list already uses is refused", async () => {
      const other = await phone.createList({ id: phone.newId(), name: "Trip", kind: "simple" });
      await rejectsWith(
        phone.createStarterList({ ...groceries(phone), id: other.id }),
        409,
        "id_taken",
      );
      expect(await phone.listLists()).toHaveLength(1);
    });

    test("an account without a subscription gets no starter list", async () => {
      await setup.lapse(phone);
      await rejectsWith(phone.createStarterList(groceries(phone)), 402, "subscription_required");
      expect(await phone.listLists()).toEqual([]);
    });
  });
}
