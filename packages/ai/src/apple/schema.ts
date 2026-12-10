import { z } from "zod";

/**
 * The shape Apple's Foundation Models framework builds a DynamicGenerationSchema from. The
 * Swift side maps each node one to one, so every rule about which JSON Schema it accepts lives
 * here, where it's tested.
 */
export type AppleSchema =
  | {
      readonly type: "object";
      readonly name: string;
      readonly description?: string;
      readonly properties: readonly AppleProperty[];
    }
  | { readonly type: "array"; readonly items: AppleSchema }
  | { readonly type: "string"; readonly choices?: readonly string[] }
  | { readonly type: "number" | "integer" | "boolean" };

export interface AppleProperty {
  readonly name: string;
  readonly description?: string;
  readonly optional: boolean;
  readonly schema: AppleSchema;
}

interface JsonSchema {
  readonly type?: string | readonly string[];
  readonly description?: string;
  readonly enum?: readonly unknown[];
  readonly anyOf?: readonly JsonSchema[];
  readonly properties?: Readonly<Record<string, JsonSchema>>;
  readonly required?: readonly string[];
  readonly items?: JsonSchema;
}

const primitives = new Set(["string", "number", "integer", "boolean"]);

function withoutNull(schema: JsonSchema): { schema: JsonSchema; nullable: boolean } {
  if (Array.isArray(schema.type) && schema.type.includes("null")) {
    const types = schema.type.filter((type) => type !== "null");
    if (types.length === 1) return { schema: { ...schema, type: types[0] }, nullable: true };
  }
  const choices = schema.anyOf ?? [];
  const others = choices.filter((choice) => choice.type !== "null");
  if (choices.length === 2 && others.length === 1 && others[0]) {
    return {
      schema: { ...others[0], description: schema.description ?? others[0].description },
      nullable: true,
    };
  }
  return { schema, nullable: false };
}

function unsupported(path: string, why: string): never {
  throw new Error(`Apple's model can't generate ${path}: ${why}.`);
}

function nodeOf(schema: JsonSchema, path: string): AppleSchema {
  if (schema.anyOf || Array.isArray(schema.type)) {
    unsupported(path, "only a property can be null, and nothing can be one of several types");
  }
  if (schema.type === "object") {
    const required = new Set(schema.required ?? []);
    return {
      type: "object",
      name: path,
      ...(schema.description ? { description: schema.description } : {}),
      properties: Object.entries(schema.properties ?? {}).map(([name, property]) => {
        if (!required.has(name)) unsupported(`${path}_${name}`, "leave it out with null instead");
        const { schema: inner, nullable } = withoutNull(property);
        return {
          name,
          ...(inner.description ? { description: inner.description } : {}),
          optional: nullable,
          schema: nodeOf({ ...inner, description: undefined }, `${path}_${name}`),
        };
      }),
    };
  }
  if (schema.type === "array") {
    if (!schema.items) unsupported(path, "an array needs its items");
    return { type: "array", items: nodeOf(schema.items, `${path}_item`) };
  }
  if (typeof schema.type === "string" && primitives.has(schema.type)) {
    if (schema.enum) {
      if (schema.type !== "string" || !schema.enum.every((value) => typeof value === "string")) {
        unsupported(path, "only strings can be one of a list");
      }
      return { type: "string", choices: schema.enum };
    }
    return { type: schema.type as "string" | "number" | "integer" | "boolean" };
  }
  return unsupported(path, `type ${JSON.stringify(schema.type)} isn't supported`);
}

/** Apple's schema for what a Zod output schema accepts; bounds are checked by Zod afterwards. */
export function appleSchemaOf(schema: z.ZodType): AppleSchema {
  const root = nodeOf(
    z.toJSONSchema(schema, { target: "draft-07", io: "input" }) as JsonSchema,
    "Output",
  );
  if (root.type !== "object") unsupported("Output", "the answer must be an object");
  return root;
}
