import type { PushSender } from "@quintal/integrations/server/push";
import type { Bucket } from "./bucket.ts";
import { computerService, type AccountDatabase, type Hosting } from "./features/computers/store.ts";
import { linkService } from "./features/links/store.ts";
import { phoneService } from "./features/notifications/store.ts";
import { fileService } from "./features/reviews/files.ts";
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
  const files = fileService(media);
  const computers = computerService(db, files, hosting);
  return {
    computers,
    files,
    settings: settingsService(db),
    phones: phoneService(db),
    push,
    keys: serverKeys(secret),
    askComputer,
    links: linkService(db, computers),
    deleteAccountData: (accountId: string) => computers.removeAll(accountId),
  };
}
