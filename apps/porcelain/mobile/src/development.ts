import { createPorcelainClient, porcelain } from "@porcelain/client";
import { translator } from "@porcelain/i18n";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import { developmentNativeSignIn } from "@quintal/auth/native-sign-in/local";
import type { Locale } from "@quintal/i18n/locales";
import { developmentIntegrations } from "@quintal/phone/app/development";
import { createURL } from "expo-linking";
import { Platform } from "react-native";
import { eventSchemas } from "./integrations/analytics/events.ts";
import { showPretendPush } from "./integrations/notifications/expo.ts";
import { changesOrder } from "./kept.ts";
import { openWorld, sampleIdToken } from "./sample-world.ts";
import { server } from "./server.ts";
import { startingPoints } from "./starting-points.ts";

export function development(locale: Locale, nativeSignIn: NativeSignIn) {
  const { address = "", session } = server;
  const client = createPorcelainClient(address, { session, appOrigin: createURL("") });
  return developmentIntegrations({
    product: porcelain,
    eventSchemas,
    nativeSignIn: developmentNativeSignIn(nativeSignIn, {
      platform: Platform.OS,
      sign: (...person) => sampleIdToken(address, person),
    }),
    points: startingPoints,
    async prepare(refresh) {
      const world = await openWorld({ address, client, refresh });
      return {
        ...world,
        organize: changesOrder.save,
        notify: (topic, title) =>
          showPretendPush(translator(locale)("push.ready"), title, {
            kind: "ready",
            topicId: world.topics[topic],
          }),
      };
    },
  });
}
