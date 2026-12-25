import { expect, test } from "vitest";
import { z } from "zod";
import { CodedError } from "../contracts/rules.ts";
import { productErrors } from "./errors.ts";
import { answersOf } from "./local.ts";

class SoldOut extends CodedError<"sold_out"> {
  readonly status = 409;
}

const { ApiError, ContractError } = productErrors("Shop");
const { parse, checked, refusing } = answersOf(
  {
    refused: (status, body) => new ApiError(status, body),
    malformed: (status, cause) => new ContractError(status, cause),
  },
  ["order_too_large"],
);

const orderSchema = z.object({ cups: z.number().max(10, { error: "order_too_large" }) });

function thrownBy(work: () => unknown) {
  try {
    return work();
  } catch (error) {
    return error;
  }
}

test("refuses input as the server does, with the product's own code when the schema names one", () => {
  expect(parse(orderSchema, { cups: 2 })).toEqual({ cups: 2 });
  expect(thrownBy(() => parse(orderSchema, { cups: 11 }))).toEqual(
    new ApiError(400, { error: "order_too_large" }),
  );
  expect(thrownBy(() => parse(orderSchema, { cups: "two" }))).toEqual(
    new ApiError(400, { error: "invalid_input" }),
  );
});

test("an answer that breaks the contract fails as it would from the server", () => {
  expect(checked(orderSchema, { cups: 2 })).toEqual({ cups: 2 });
  expect(thrownBy(() => checked(orderSchema, { cups: 11 }))).toBeInstanceOf(ContractError);
});

test("turns a coded refusal into the client's error and leaves any other failure alone", async () => {
  expect(await refusing(async () => "made")).toBe("made");
  await expect(refusing(() => Promise.reject(new SoldOut("sold_out")))).rejects.toEqual(
    new ApiError(409, { error: "sold_out" }),
  );
  const broken = new TypeError("broken");
  await expect(refusing(() => Promise.reject(broken))).rejects.toBe(broken);
});
