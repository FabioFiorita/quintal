import { CodedError } from "@quintal/api/contracts/rules";
import type { SubscriptionErrorCode } from "./codes.pure.ts";

const statusFor: Record<SubscriptionErrorCode, 402 | 503> = {
  subscription_required: 402,
  subscription_check_failed: 503,
};

export class SubscriptionsError extends CodedError<SubscriptionErrorCode> {
  override name = "SubscriptionsError";
  readonly status = statusFor[this.code];
}
