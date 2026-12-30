interface Schema {
  readonly $ref?: string;
  readonly type?: string | readonly string[];
  readonly properties?: Readonly<Record<string, Schema>>;
  readonly required?: readonly string[];
}

interface Operation {
  readonly parameters?: readonly { in: string; name: string; required?: boolean }[];
  readonly requestBody?: { content?: Readonly<Record<string, { schema?: Schema }>> };
  readonly responses?: Readonly<Record<string, unknown>>;
}

export interface ApiDocument {
  readonly paths?: object;
  readonly components?: { readonly schemas?: object };
}

function operations({ paths = {} }: ApiDocument) {
  return Object.entries(paths as Record<string, Record<string, Operation>>).flatMap(
    ([path, methods]) =>
      Object.entries(methods).map(([method, operation]) => ({
        name: `${method.toUpperCase()} ${path}`,
        operation,
      })),
  );
}

const fields = (names: readonly string[]) => (names.length > 0 ? ` {${names.join(", ")}}` : "");

function resolved(document: ApiDocument, schema: Schema | undefined): Schema | undefined {
  const name = schema?.$ref?.split("/").at(-1);
  if (name === undefined) return schema;
  return (document.components?.schemas as Record<string, Schema> | undefined)?.[name];
}

/** One line for each route: its method and path, then what it takes, with "?" after what may be left out. */
export function routeLines(document: ApiDocument, words: readonly string[] = []) {
  return operations(document)
    .map(({ name, operation: { parameters = [], requestBody } }) => {
      const [kind, content] = Object.entries(requestBody?.content ?? {})[0] ?? [];
      const body = resolved(document, content?.schema);
      const optional = (field: string) => (body?.required?.includes(field) ? field : `${field}?`);
      const query = parameters.filter((parameter) => parameter.in === "query");
      const asked = query.map(({ name, required }) => `${name}${required ? "" : "?"}`);
      return [
        name,
        asked.length > 0 ? ` ?${asked.join("&")}` : "",
        fields(Object.keys(body?.properties ?? {}).map(optional)),
        kind && kind !== "application/json" ? ` (${kind})` : "",
      ].join("");
    })
    .filter((line) => words.every((word) => line.toLowerCase().includes(word.toLowerCase())));
}

/** Everything the API document says about one route, with the shared schemas it names. */
export function routeDetails(document: ApiDocument, name: string) {
  const found = operations(document).find((route) => route.name === name);
  if (!found) throw new Error(`No route "${name}". routes lists them.`);
  const all = (document.components?.schemas ?? {}) as Record<string, unknown>;
  const schemas = new Map<string, unknown>();
  const collect = (value: unknown) => {
    for (const [, schema] of JSON.stringify(value).matchAll(/#\/components\/schemas\/([^"]+)/g)) {
      if (schema === undefined || schemas.has(schema)) continue;
      schemas.set(schema, all[schema]);
      collect(all[schema] ?? null);
    }
  };
  collect(found.operation);
  const { parameters, requestBody, responses } = found.operation;
  return { route: name, parameters, requestBody, responses, schemas: Object.fromEntries(schemas) };
}
