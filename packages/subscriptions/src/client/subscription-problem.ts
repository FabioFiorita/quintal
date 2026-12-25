import { refusedWith } from "@quintal/api/client";
import { accountProblem } from "@quintal/auth/client";

export function subscriptionProblem(error: unknown) {
  return refusedWith(error, "subscription_check_failed")
    ? "subscription.checkFailed"
    : accountProblem(error);
}
