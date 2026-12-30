import type { Bucket } from "./bucket.ts";
import { r2Clips } from "./features/clips/files.ts";
import { clipService } from "./features/clips/store.ts";
import { computerService, type AccountDatabase, type Hosting } from "./features/computers/store.ts";
import { linkService } from "./features/links/store.ts";
import { reviewService } from "./features/reviews/store.ts";
import { settingsService } from "./features/settings/store.ts";
import { visitService } from "./features/visits/store.ts";
import { serverKeys } from "./keys.ts";

export function cloudServices(
  db: AccountDatabase,
  buckets: { clips: Bucket; media: Bucket },
  hosting: Hosting,
  secret: string,
  askComputer: typeof fetch,
) {
  const computers = computerService(db, hosting);
  const reviews = reviewService(db, buckets.media);
  return {
    computers,
    reviews,
    settings: settingsService(db),
    keys: serverKeys(secret),
    askComputer,
    links: linkService(db, computers),
    visits: visitService(db),
    clips: clipService(r2Clips(buckets.clips)),
    async deleteAccountData(accountId: string) {
      await computers.removeAll(accountId);
      await reviews.removeAll(accountId);
    },
  };
}
