export class RefusedError<
  Code extends string = string,
  Body extends { readonly error: Code } = { readonly error: Code },
> extends Error {
  readonly status: number;
  readonly body: Body;

  constructor(product: string, status: number, body: Body) {
    super(`${product} API returned HTTP ${status}: ${body.error}`);
    this.name = `${product}ApiError`;
    this.status = status;
    this.body = body;
  }
}

export class MalformedResponseError extends Error {
  readonly status: number;

  constructor(product: string, status: number, cause: unknown) {
    super(`${product} API response does not match the contract (HTTP ${status})`, { cause });
    this.name = `${product}ContractError`;
    this.status = status;
  }
}

class OfflineChangeError extends Error {
  constructor(product: string) {
    super(`This change needs a connection to ${product}.`);
    this.name = `${product}OfflineError`;
  }
}

export function isOfflineError(error: unknown) {
  return error instanceof OfflineChangeError;
}

export function refusedWith(error: unknown, ...codes: readonly string[]) {
  return error instanceof RefusedError && codes.includes(error.body.error);
}

export function productErrors<Body extends { readonly error: string }>(product: string) {
  class ApiError extends RefusedError<Body["error"], Body> {
    constructor(status: number, body: Body) {
      super(product, status, body);
    }
  }
  const refusedWithCode: (error: unknown, ...codes: readonly Body["error"][]) => boolean =
    refusedWith;
  return {
    ApiError,
    refusal: (error: unknown): Body | undefined =>
      error instanceof ApiError ? error.body : undefined,
    refusedWith: refusedWithCode,
    ContractError: class extends MalformedResponseError {
      constructor(status: number, cause: unknown) {
        super(product, status, cause);
      }
    },
    OfflineError: class extends OfflineChangeError {
      constructor() {
        super(product);
      }
    },
  };
}

export function isTransient(error: unknown) {
  if (error instanceof RefusedError) return error.status === 429 || error.status >= 500;
  return !(error instanceof MalformedResponseError || error instanceof OfflineChangeError);
}

export function endsSession(error: unknown) {
  return (
    error instanceof RefusedError && error.status === 401 && refusedWith(error, "not_signed_in")
  );
}
