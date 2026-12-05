import { expect, test } from "vitest";
import { withoutBounds } from "./wire-schema.pure.ts";

test("drops length, range, pattern and step bounds at every depth", () => {
  expect(
    withoutBounds({
      type: "object",
      properties: {
        items: {
          type: "array",
          minItems: 1,
          maxItems: 50,
          items: {
            type: "object",
            properties: {
              name: { type: "string", minLength: 1, maxLength: 120, pattern: "^\\S" },
              count: {
                anyOf: [{ type: "integer", minimum: 0, maximum: 999_999 }, { type: "null" }],
              },
              price: {
                type: "number",
                exclusiveMinimum: 0,
                exclusiveMaximum: 10,
                multipleOf: 0.01,
              },
            },
            required: ["name", "count", "price"],
            additionalProperties: false,
          },
        },
        pair: {
          type: "array",
          items: [{ type: "string", maxLength: 3 }],
          additionalItems: { type: "number", maximum: 5 },
        },
        tags: {
          type: "object",
          propertyNames: { type: "string", maxLength: 40 },
          additionalProperties: { type: "string", minLength: 2 },
        },
        node: { $ref: "#/$defs/node" },
      },
      required: ["items"],
      $defs: { node: { type: "string", maxLength: 9 } },
    }),
  ).toEqual({
    type: "object",
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            count: { anyOf: [{ type: "integer" }, { type: "null" }] },
            price: { type: "number" },
          },
          required: ["name", "count", "price"],
          additionalProperties: false,
        },
      },
      pair: { type: "array", items: [{ type: "string" }], additionalItems: { type: "number" } },
      tags: {
        type: "object",
        propertyNames: { type: "string" },
        additionalProperties: { type: "string" },
      },
      node: { $ref: "#/$defs/node" },
    },
    required: ["items"],
    $defs: { node: { type: "string" } },
  });
});

test("keeps fields named like a bound, and descriptions, enums and defaults as written", () => {
  const schema = {
    type: "object",
    description: "A dose range.",
    properties: {
      minimum: { type: "number", description: "The lowest dose." },
      pattern: { type: "string", enum: ["daily", "weekly"] },
      limits: { type: "object", default: { maximum: 3 } },
    },
    required: ["minimum", "pattern", "limits"],
  };
  expect(withoutBounds(schema)).toEqual(schema);
});
