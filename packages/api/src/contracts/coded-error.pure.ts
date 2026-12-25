export abstract class CodedError<Code extends string = string> extends Error {
  readonly code: Code;
  abstract readonly status: 400 | 401 | 402 | 403 | 404 | 409 | 410 | 413 | 429 | 503;
  readonly headers: Readonly<Record<string, string>> = {};
  readonly isReported: boolean = false;

  constructor(code: Code, options?: ErrorOptions) {
    super(code, options);
    this.code = code;
  }

  get body(): { error: Code } {
    return { error: this.code };
  }
}
