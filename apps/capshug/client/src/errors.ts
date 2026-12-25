import { MalformedResponseError, OfflineChangeError, RefusedError } from "@quintal/api/client";
import type { ApiError, ApiErrorCode } from "@capshug/contracts";

export class CapshugApiError extends RefusedError<ApiErrorCode, ApiError> {
  readonly resetsAt: string | null;

  constructor(status: number, body: ApiError) {
    super("Capshug", status, body);
    this.name = "CapshugApiError";
    this.resetsAt = body.error === "ai_limit_reached" ? body.resetsAt : null;
  }
}

export class CapshugContractError extends MalformedResponseError {
  constructor(status: number, cause: unknown) {
    super("Capshug", status, cause);
    this.name = "CapshugContractError";
  }
}

export class CapshugOfflineError extends OfflineChangeError {
  constructor() {
    super("Capshug");
    this.name = "CapshugOfflineError";
  }
}

export { endsSession } from "@quintal/api/client";
