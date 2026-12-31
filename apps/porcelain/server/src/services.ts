import type { PushSender } from "@quintal/integrations/server/push";
import type { Bucket } from "./bucket.ts";
import { computerService, type AccountDatabase, type Hosting } from "./features/computers/store.ts";
import { linkService } from "./features/links/store.ts";
import { phoneService } from "./features/notifications/store.ts";
import { reviewService } from "./features/reviews/store.ts";
import { settingsService } from "./features/settings/store.ts";
import { serverKeys } from "./keys.ts";

export function cloudServices(
  db: AccountDatabase,
  media: Bucket,
  hosting: Hosting,
  secret: string,
  askComputer: typeof fetch,
  push: PushSender,
) {
  const computers = computerService(db, hosting);
  const reviews = reviewService(db, media);
  return {
    computers,
    reviews,
    settings: settingsService(db),
    phones: phoneService(db),
    push,
    keys: serverKeys(secret),
    askComputer,
    links: linkService(db, computers),
    async deleteAccountData(accountId: string) {
      await computers.removeAll(accountId);
      await reviews.removeAll(accountId);
    },
  };
}
