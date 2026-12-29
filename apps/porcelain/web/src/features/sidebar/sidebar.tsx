import { Rail } from "./rail.tsx";
import { ReviewList } from "./review-list.tsx";

export function Sidebar({ onLeave }: { onLeave?: () => void }) {
  return (
    <div className="flex h-full [--after-lights:36px] [--rail:48px]">
      <Rail onLeave={onLeave} />
      <div className="min-w-0 flex-1">
        <ReviewList onLeave={onLeave} />
      </div>
    </div>
  );
}
