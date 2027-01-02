import { reviewWorkEventSchemas } from "@porcelain/client/events";
import { appEventSchemas, notificationEventSchemas } from "@quintal/phone/app/events";

export const eventSchemas = {
  ...appEventSchemas([
    "reviews",
    "review",
    "proof",
    "comment",
    "labels",
    "code",
    "file",
    "patterns",
    "pattern",
    "thread",
  ]),
  ...notificationEventSchemas,
  ...reviewWorkEventSchemas,
};
