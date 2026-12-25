import { answersOf } from "@quintal/api/client/local";
import { tastik } from "../../../product.ts";

export const { parse, checked, refusing } = answersOf(tastik.failures);
