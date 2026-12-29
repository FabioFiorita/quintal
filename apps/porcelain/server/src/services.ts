import { computerService, type Hosting } from "./features/computers/store.ts";
import { linkService } from "./features/links/store.ts";
import { visitService } from "./features/visits/store.ts";

export function cloudServices(db: D1Database, hosting: Hosting) {
  const computers = computerService(db, hosting);
  return {
    computers,
    links: linkService(db, computers),
    visits: visitService(db),
    deleteAccountData: (accountId: string) => computers.removeAll(accountId),
  };
}
