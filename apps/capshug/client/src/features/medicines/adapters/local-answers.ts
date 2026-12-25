import { scheduleErrorCodes } from "@capshug/contracts";
import { answersOf } from "@quintal/api/client/local";
import { capshug } from "../../../product.ts";

export const { parse, checked, refusing } = answersOf(capshug.failures, scheduleErrorCodes);
