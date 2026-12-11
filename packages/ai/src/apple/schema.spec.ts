import { expect, test } from "vitest";
import { z } from "zod";
import { appleSchemaOf } from "./schema.ts";

test("turns nested objects, arrays, choices and null into Apple's schema", () => {
  const schema = z
    .object({
      medicines: z
        .array(
          z.object({
            name: z.string().nullable().describe("As written."),
            form: z.enum(["pill", "liquid"]).nullable(),
            amount: z.number().nullable(),
            times: z.array(z.string()).describe("HH:MM"),
            doses: z.int().min(1),
            asNeeded: z.boolean(),
          }),
        )
        .describe("One per medicine."),
    })
    .describe("What was read.");
  expect(appleSchemaOf(schema)).toEqual({
    type: "object",
    name: "Output",
    description: "What was read.",
    properties: [
      {
        name: "medicines",
        description: "One per medicine.",
        optional: false,
        schema: {
          type: "array",
          items: {
            type: "object",
            name: "Output_medicines_item",
            properties: [
              {
                name: "name",
                description: "As written.",
                optional: true,
                schema: { type: "string" },
              },
              {
                name: "form",
                optional: true,
                schema: { type: "string", choices: ["pill", "liquid"] },
              },
              { name: "amount", optional: true, schema: { type: "number" } },
              {
                name: "times",
                description: "HH:MM",
                optional: false,
                schema: { type: "array", items: { type: "string" } },
              },
              { name: "doses", optional: false, schema: { type: "integer" } },
              { name: "asNeeded", optional: false, schema: { type: "boolean" } },
            ],
          },
        },
      },
    ],
  });
});

test("refuses what Apple's schema can't say, naming where", () => {
  expect(() => appleSchemaOf(z.object({ note: z.string().optional() }))).toThrow(
    "Apple's model can't generate Output_note: leave it out with null instead.",
  );
  expect(() => appleSchemaOf(z.object({ ids: z.array(z.string().nullable()) }))).toThrow(
    "Output_ids_item",
  );
  expect(() => appleSchemaOf(z.object({ id: z.union([z.string(), z.number()]) }))).toThrow(
    "Output_id",
  );
  expect(() => appleSchemaOf(z.array(z.string()))).toThrow("the answer must be an object");
});
