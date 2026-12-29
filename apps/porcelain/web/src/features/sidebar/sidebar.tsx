import { Rail } from "./rail.tsx";
import { ReviewList } from "./review-list.tsx";

export function Sidebar({ onLeave }: { onLeave?: () => void }) {
  return (
    <div className="railed flex h-full">
      <Rail onLeave={onLeave} />
      <div className="min-w-0 flex-1">
        <ReviewList onLeave={onLeave} />
      </div>
    </div>
  );
}
