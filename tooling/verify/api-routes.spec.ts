import { expect, test } from "vitest";
import { routeDetails, routeLines } from "./api-routes.ts";

const document = {
  paths: {
    "/api/doses/take": {
      post: {
        requestBody: {
          content: { "application/json": { schema: { $ref: "#/components/schemas/Take" } } },
        },
      },
    },
    "/api/history": {
      get: {
        parameters: [
          { in: "query", name: "day", required: true },
          { in: "query", name: "personId" },
        ],
      },
    },
  },
  components: {
    schemas: {
      Take: {
        properties: {
          doseIds: { type: "array", items: { $ref: "#/components/schemas/Id" } },
          at: {},
        },
        required: ["doseIds"],
      },
      Id: { type: "string" },
      Other: { type: "string" },
    },
  },
};

test("each route says what it takes, and words narrow the list", () => {
  expect(routeLines(document)).toEqual([
    "POST /api/doses/take {doseIds, at?}",
    "GET /api/history ?day&personId?",
  ]);
  expect(routeLines(document, ["HISTORY"])).toEqual(["GET /api/history ?day&personId?"]);
});

test("one route brings only the schemas it uses, however deep", () => {
  expect(Object.keys(routeDetails(document, "POST /api/doses/take").schemas)).toEqual([
    "Take",
    "Id",
  ]);
  expect(() => routeDetails(document, "GET /api/nope")).toThrow('No route "GET /api/nope"');
});
