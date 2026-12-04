export interface ApiResponse {
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
}

interface Schema<T> {
  parse(value: unknown): T;
}

export interface ResponseFailures<Body> {
  readonly errorSchema: Schema<Body>;
  refused(status: number, body: Body): Error;
  malformed(status: number, cause: unknown): Error;
}

async function readBody<T, Body>(
  response: ApiResponse,
  schema: Schema<T>,
  failures: ResponseFailures<Body>,
) {
  try {
    return schema.parse(await response.json());
  } catch (cause) {
    throw failures.malformed(response.status, cause);
  }
}

async function refuseUnlessOk<Body>(response: ApiResponse, failures: ResponseFailures<Body>) {
  if (!response.ok) {
    throw failures.refused(
      response.status,
      await readBody(response, failures.errorSchema, failures),
    );
  }
}

export function responseReader<Body>(failures: ResponseFailures<Body>) {
  return {
    read: async <T>(response: ApiResponse, schema: Schema<T>): Promise<T> => {
      await refuseUnlessOk(response, failures);
      return readBody(response, schema, failures);
    },
    empty: async (response: ApiResponse): Promise<void> => {
      await refuseUnlessOk(response, failures);
    },
  };
}
