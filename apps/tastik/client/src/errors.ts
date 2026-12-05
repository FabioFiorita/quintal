import { MalformedResponseError, OfflineChangeError, RefusedError } from "@quintal/api/client";
import type { ApiError, ApiErrorCode } from "@tastik/contracts";

export class TastikApiError extends RefusedError<ApiErrorCode, ApiError> {
  constructor(status: number, body: ApiError) {
    super("Tastik", status, body);
    this.name = "TastikApiError";
  }
}

export class TastikContractError extends MalformedResponseError {
  constructor(status: number, cause: unknown) {
    super("Tastik", status, cause);
    this.name = "TastikContractError";
  }
}

export class TastikOfflineError extends OfflineChangeError {
  constructor() {
    super("Tastik");
    this.name = "TastikOfflineError";
  }
}

export { endsSession } from "@quintal/api/client";
