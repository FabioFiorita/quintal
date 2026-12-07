import { createLocalPush } from "./local.ts";
import { testPushSender } from "./testing.ts";

testPushSender("local push", () => {
  const local = createLocalPush();
  return {
    push: local.push,
    delivered: () => local.sent.map(({ token }) => token),
    reject: (token) => local.reject(token),
    refuse: (token, code, provider) => local.refuse(token, code, provider),
    rejectLater: (token) => local.rejectLater(token),
    refuseLater: (token, code, provider) => local.refuseLater(token, code, provider),
    breakDown: () => {
      local.unreachable = true;
    },
  };
});
