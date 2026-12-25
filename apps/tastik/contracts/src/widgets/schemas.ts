import { z } from "zod";
import { itemValueSchemas, listSchema } from "../lists/schemas.ts";
import { widgetLimits } from "./snapshot.pure.ts";

const { stage } = itemValueSchemas;
const itemBase = { id: z.uuid(), name: z.string() };
const done = z.boolean();

const widgetItemSchema = z.discriminatedUnion("kind", [
  z.object({ ...itemBase, kind: z.literal("simple"), done }),
  z.object({
    ...itemBase,
    kind: z.literal("stepper"),
    done,
    count: z.number().min(0),
    step: z.number().positive(),
  }),
  z.object({
    ...itemBase,
    kind: z.literal("calculator"),
    done,
    amount: z.number().describe("The item's count × its amount."),
  }),
  z.object({ ...itemBase, kind: z.literal("kanban"), stage }),
]);

const widgetListSchema = listSchema
  .pick({
    id: true,
    name: true,
    kind: true,
    icon: true,
    color: true,
    hideCheckboxes: true,
    itemCount: true,
    doneCount: true,
  })
  .extend({
    total: z
      .number()
      .nullable()
      .describe(
        "What the unticked amounts add up to; null when the list hides its total or no item has an amount.",
      ),
    readOnly: z
      .boolean()
      .describe(
        "True when the server confirmed the owner's plan ended and the list isn't one of the free ones, so a change would be refused and the widget offers none. False when the check couldn't be made.",
      ),
    items: z
      .array(widgetItemSchema)
      .max(widgetLimits.itemsPerList)
      .describe(
        "The first items the phone app shows: this account's order and completed filter, with a kanban list's cards by stage.",
      ),
  });

export const widgetSnapshotSchema = z.object({
  lists: z
    .array(widgetListSchema)
    .max(widgetLimits.lists)
    .describe("The lists the account opens, the one changed last first."),
});

export type WidgetItem = z.infer<typeof widgetItemSchema>;
export type WidgetList = z.infer<typeof widgetListSchema>;
export type WidgetSnapshot = z.infer<typeof widgetSnapshotSchema>;
