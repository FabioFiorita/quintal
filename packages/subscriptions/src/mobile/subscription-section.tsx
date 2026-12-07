import { InfoRow, LinkRow, Rows } from "@quintal/ui/mobile";
import type { ManagedSubscription } from "./manage-subscription.ts";

export function SubscriptionSection({
  subscription: { active, plan, status, open, words },
  onSubscribe,
}: {
  subscription: ManagedSubscription;
  onSubscribe: () => void;
}) {
  if (active === undefined) return null;
  if (!active) {
    return (
      <Rows title={words.section}>
        <LinkRow label={words.subscribe} detail={status} onPress={onSubscribe} />
      </Rows>
    );
  }
  if (!status && !open) return null;
  return (
    <Rows title={words.section}>
      {status ? <InfoRow label={plan ?? status} detail={plan ? status : null} /> : null}
      {open ? <LinkRow label={words.manage} onPress={open} /> : null}
    </Rows>
  );
}
