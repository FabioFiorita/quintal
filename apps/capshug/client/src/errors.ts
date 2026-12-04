import { MalformedResponseError, RefusedError } from "@quintal/api/client";
import type { ApiError, ApiErrorCode } from "@capshug/contracts";

export class CapshugApiError extends RefusedError<ApiErrorCode> {
  constructor(status: number, body: ApiError) {
    super("Capshug", status, body);
    this.name = "CapshugApiError";
  }
}

export class CapshugContractError extends MalformedResponseError {
  constructor(status: number, cause: unknown) {
    super("Capshug", status, cause);
    this.name = "CapshugContractError";
  }
}

export { endsSession } from "@quintal/api/client";
