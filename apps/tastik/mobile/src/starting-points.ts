import type { StartingPoints } from "@quintal/api/client/local";
import type { PhoneSetup } from "@quintal/phone/development";
import { TastikContractError, type FirstRunOnDevice } from "@tastik/client";
import type { TastikSandbox } from "@tastik/client/sandbox";
import {
  deleteLists,
  signedOut,
  startingPoints as everywhere,
} from "@tastik/client/starting-points";
import type { oldTastikPhones } from "./features/import/fixtures.ts";

type Setup = PhoneSetup<TastikSandbox, FirstRunOnDevice, keyof typeof oldTastikPhones>;

async function withOldLists(setup: Setup, phone: keyof typeof oldTastikPhones) {
  await deleteLists(setup);
  await setup.keepOldApp(phone);
}

export const startingPoints: StartingPoints<Setup> = {
  ...everywhere,
  "welcome-back": {
    group: "First run and sign-in",
    label: "Welcome back, from the old app",
    look: "Someone who updated from the old app and has no account yet.",
    async open(setup) {
      await setup.keepOldApp("everyday");
      await signedOut(setup);
    },
  },
  "restore-purchase": {
    group: "Subscription",
    label: "Restore an old purchase",
    look: "Restore purchases on the paywall finds it and opens Lists.",
    async open(setup) {
      await deleteLists(setup);
      await setup.holdOldPurchase();
    },
  },
  "import-offer": {
    group: "Old app's lists",
    label: "Bring in the old lists",
    look: "Bring them in, or choose Not now and find it again in Settings.",
    open: (setup) => withOldLists(setup, "everyday"),
  },
  "import-old-pro": {
    group: "Old app's lists",
    label: "Bring in the old lists, with an old Pro",
    look: "After the import or Not now, it asks about Pro. Restore purchases finds it.",
    async open(setup) {
      await withOldLists(setup, "everyday");
      await setup.holdOldPurchase();
    },
  },
  "import-untidy": {
    group: "Old app's lists",
    label: "Bring in untidy lists",
    look: "Before the import, it says what changes to fit.",
    open: (setup) => withOldLists(setup, "untidy"),
  },
  "import-fails": {
    group: "Old app's lists",
    label: "The import fails once",
    look: "The first try fails and says so. Try again brings everything in once.",
    async open(setup) {
      await withOldLists(setup, "everyday");
      setup.client.failNext("importV4Data", new TypeError("Network request failed"));
    },
  },
  "lists-dont-load": {
    group: "When something fails",
    label: "Lists don't load",
    look: "It says so, and Try again brings them back.",
    async open({ client }) {
      await client.listLists();
      client.failNext("listLists", new TastikContractError(400, "Starting point"));
    },
  },
};
