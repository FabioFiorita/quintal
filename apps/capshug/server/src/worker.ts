import { perAddress } from "@quintal/api/server";
import { productWorker } from "@quintal/server/worker";
import { createApp } from "./app.ts";
import { deleteAccountData } from "./features/accounts/delete-account-data.ts";
import { medicineCatalog } from "./integrations/catalog/medicine-catalog.ts";
import { anvisaCatalogStore, rxTermsStore } from "./integrations/catalog/store.ts";
import { expoPush } from "@quintal/integrations/server/push/expo";
import { capshugJobs } from "./jobs.ts";
import { capshug } from "./product.ts";
import { capshugStores } from "./stores.ts";

type WorkerEnv = Env & { EXPO_PUSH_ACCESS_TOKEN?: string };

const push = (env: WorkerEnv) => expoPush({ accessToken: env.EXPO_PUSH_ACCESS_TOKEN });

export default productWorker(capshug, {
  app: createApp(),
  dependencies(env: WorkerEnv, { revenueCat }) {
    const stores = capshugStores(env.DB);
    return {
      ...stores,
      deleteAccountData: deleteAccountData(stores.medicines, revenueCat),
      onDevicesSignedOut: (devices) => stores.reminders.removeSignedOutDevices(devices),
      push: push(env),
      catalog: medicineCatalog(anvisaCatalogStore(env.DB), rxTermsStore(env.DB)),
      allowSearch: perAddress(env.CATALOG_SEARCHES),
    };
  },
  jobs: (env, services) => capshugJobs({ ...services, db: env.DB, push: push(env) }),
}) satisfies ExportedHandler<WorkerEnv>;
