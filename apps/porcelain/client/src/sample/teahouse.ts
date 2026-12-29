export const patch = `diff --git a/src/orders.ts b/src/orders.ts
index 98f16b3..0dce8af 100644
--- a/src/orders.ts
+++ b/src/orders.ts
@@ -1,12 +1,13 @@
 export interface Order {
   id: string;
   card: string;
   cents: number;
+  refundedAt?: Date;
 }
 
 const saved = new Map<string, Order>();
 
 export const orders = {
   find: async (id: string) => saved.get(id)!,
   save: async (order: Order) => void saved.set(order.id, order),
 };
diff --git a/src/refunds/refund-button.ts b/src/refunds/refund-button.ts
index e355945..a5528f9 100644
--- a/src/refunds/refund-button.ts
+++ b/src/refunds/refund-button.ts
@@ -1,6 +1,7 @@
 import { refund } from "./refund.ts";
 
 export async function onRefund(orderId: string) {
   const { sent } = await refund(orderId);
+  if (sent === 0) return "This order was already refunded.";
   return \`Sent back: \${sent / 100}\`;
 }
diff --git a/src/refunds/refund.ts b/src/refunds/refund.ts
index 85d4ae8..0383ebb 100644
--- a/src/refunds/refund.ts
+++ b/src/refunds/refund.ts
@@ -1,8 +1,10 @@
 import { bank } from "../bank.ts";
 import { orders } from "../orders.ts";
 
 export async function refund(orderId: string) {
   const order = await orders.find(orderId);
+  if (order.refundedAt) return { sent: 0 };
   await bank.send(order.card, order.cents);
+  await orders.save({ ...order, refundedAt: new Date() });
   return { sent: order.cents };
 }
diff --git a/test/refund.test.ts b/test/refund.test.ts
new file mode 100644
index 0000000..a0d703d
--- /dev/null
+++ b/test/refund.test.ts
@@ -0,0 +1,9 @@
+import { expect, test } from "vitest";
+import { refund } from "../src/refunds/refund.ts";
+import { bank } from "./harness.ts";
+
+test("a second refund sends nothing", async () => {
+  await refund("tea-204");
+  await refund("tea-204");
+  expect(bank.sent).toHaveLength(1);
+});

`;
