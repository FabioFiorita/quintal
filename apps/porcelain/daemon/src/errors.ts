import type { DaemonErrorCode } from "@porcelain/contracts";
import { CodedError } from "@quintal/api/contracts/rules";

const statusFor: Record<DaemonErrorCode, 400 | 401 | 403 | 404 | 409 | 413 | 503> = {
  invalid_input: 400,
  not_connected: 401,
  not_found: 404,
  already_exists: 409,
  not_a_repository: 400,
  missing_folder: 400,
  missing_ref: 409,
  missing_media: 400,
  forbidden_path: 403,
  binary_file: 409,
  file_too_large: 413,
  file_changed: 409,
  change_moved: 409,
  no_worktree: 409,
  wrong_branch: 409,
  nothing_to_send: 409,
  git_failed: 409,
  already_linked: 409,
  no_cloudflared: 409,
  account_unreachable: 503,
  not_linked: 409,
  storage_full: 409,
};

export class DaemonError extends CodedError<DaemonErrorCode> {
  override name = "DaemonError";
  readonly status = statusFor[this.code];
  readonly detail: string | undefined;

  constructor(code: DaemonErrorCode, detail?: string) {
    super(code);
    this.detail = detail;
  }

  override get body() {
    return { error: this.code, ...(this.detail === undefined ? {} : { detail: this.detail }) };
  }
}
