import { reviewWorkEventSchemas } from "@porcelain/client/events";
import { webEventSchemas } from "@quintal/web/events";
import { screens } from "../screens.ts";

export const eventSchemas = { ...webEventSchemas(screens), ...reviewWorkEventSchemas };
