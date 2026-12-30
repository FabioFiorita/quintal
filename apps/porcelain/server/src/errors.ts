import type { CloudErrorCode } from "@porcelain/contracts";
import { CodedError } from "@quintal/api/contracts/rules";

const statusFor = {
  invalid_input: 400,
  not_signed_in: 401,
  not_linked: 401,
  linking_closed: 403,
  not_found: 404,
  too_many_computers: 409,
  storage_full: 409,
  file_too_large: 413,
  too_many_changes: 429,
  tunnel_failed: 503,
  computer_off: 503,
} as const satisfies Record<CloudErrorCode, number>;

export class CloudError extends CodedError<CloudErrorCode> {
  override name = "CloudError";
  readonly status = statusFor[this.code];
  override readonly isReported = this.code === "tunnel_failed";
}
