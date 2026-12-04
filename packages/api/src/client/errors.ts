export class RefusedError<Code extends string = string> extends Error {
  readonly status: number;
  readonly body: { readonly error: Code };

  constructor(product: string, status: number, body: { readonly error: Code }) {
    super(`${product} API returned HTTP ${status}: ${body.error}`);
    this.status = status;
    this.body = body;
  }
}

export class MalformedResponseError extends Error {
  readonly status: number;

  constructor(product: string, status: number, cause: unknown) {
    super(`${product} API response does not match the contract (HTTP ${status})`, { cause });
    this.status = status;
  }
}

export class OfflineChangeError extends Error {
  constructor(product: string) {
    super(`This change needs a connection to ${product}.`);
  }
}

export function isTransient(error: unknown) {
  if (error instanceof RefusedError) return error.status === 429 || error.status >= 500;
  return !(error instanceof MalformedResponseError || error instanceof OfflineChangeError);
}

export function endsSession(error: unknown) {
  return (
    error instanceof RefusedError && error.status === 401 && error.body.error === "not_signed_in"
  );
}
