import { perConnection } from "@quintal/api/server";
import { productWorker } from "@quintal/server/worker";
import { createApp } from "./app.ts";
import { deleteAccountData } from "./features/accounts/delete-account-data.ts";
import { medicineCatalog } from "./integrations/catalog/medicine-catalog.ts";
import { anvisaCatalogStore, rxTermsStore } from "./integrations/catalog/store.ts";
import { expoPush } from "./integrations/push/expo.ts";
import { capshugJobs } from "./jobs.ts";
import { capshug } from "./product.ts";
import { capshugStores } from "./stores.ts";

type CapshugEnv = Env & { EXPO_PUSH_ACCESS_TOKEN?: string };

const push = (env: CapshugEnv) => expoPush({ accessToken: env.EXPO_PUSH_ACCESS_TOKEN });

export default productWorker(capshug, {
  app: createApp(),
  dependencies(env: CapshugEnv, { revenueCat }) {
    const stores = capshugStores(env.DB);
    return {
      ...stores,
      deleteAccountData: deleteAccountData(stores.medicines, revenueCat),
      onDevicesSignedOut: (devices) => stores.reminders.removeSignedOutDevices(devices),
      push: push(env),
      catalog: medicineCatalog(anvisaCatalogStore(env.DB), rxTermsStore(env.DB)),
      allowSearch: perConnection(env.CATALOG_SEARCHES),
    };
  },
  jobs: (env, services) => capshugJobs({ ...services, db: env.DB, push: push(env) }),
}) satisfies ExportedHandler<CapshugEnv>;
