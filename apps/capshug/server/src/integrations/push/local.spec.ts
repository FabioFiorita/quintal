import { createLocalPush } from "./local.ts";
import { testPushSender } from "./testing.ts";

testPushSender("local push", () => {
  const local = createLocalPush();
  return {
    push: local.push,
    delivered: () => local.sent.map(({ token }) => token),
    reject: (token) => local.reject(token),
    breakDown: () => {
      local.unreachable = true;
    },
  };
});
