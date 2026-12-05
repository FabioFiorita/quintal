export type JsonSchema = { [keyword: string]: unknown };

const boundKeywords = new Set([
  "minItems",
  "maxItems",
  "minLength",
  "maxLength",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "pattern",
  "multipleOf",
]);

const subschemaKeywords = new Set([
  "items",
  "prefixItems",
  "additionalItems",
  "contains",
  "additionalProperties",
  "propertyNames",
  "anyOf",
  "oneOf",
  "allOf",
  "not",
  "if",
  "then",
  "else",
]);

const subschemaMapKeywords = new Set(["properties", "patternProperties", "$defs", "definitions"]);

function isJsonSchema(value: unknown): value is JsonSchema {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function looseSubschema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(looseSubschema);
  return isJsonSchema(value) ? withoutBounds(value) : value;
}

function looseSubschemaMap(value: unknown): unknown {
  if (!isJsonSchema(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([name, schema]) => [name, looseSubschema(schema)]),
  );
}

export function withoutBounds(schema: JsonSchema): JsonSchema {
  return Object.fromEntries(
    Object.entries(schema).flatMap(([keyword, value]) => {
      if (boundKeywords.has(keyword)) return [];
      if (subschemaKeywords.has(keyword)) return [[keyword, looseSubschema(value)]];
      if (subschemaMapKeywords.has(keyword)) return [[keyword, looseSubschemaMap(value)]];
      return [[keyword, value]];
    }),
  );
}
