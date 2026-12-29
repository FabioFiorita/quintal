import { clipService, type ClipFiles } from "./features/clips/store.ts";
import { computerService, type AccountDatabase, type Hosting } from "./features/computers/store.ts";
import { linkService } from "./features/links/store.ts";
import { visitService } from "./features/visits/store.ts";

export function cloudServices(db: AccountDatabase, clips: ClipFiles, hosting: Hosting) {
  const computers = computerService(db, hosting);
  return {
    computers,
    links: linkService(db, computers),
    visits: visitService(db),
    clips: clipService(clips),
    deleteAccountData: (accountId: string) => computers.removeAll(accountId),
  };
}
