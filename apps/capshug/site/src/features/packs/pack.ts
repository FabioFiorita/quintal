import type { Schedule } from "@capshug/contracts";
import {
  blisterRows,
  boxesOf,
  isRunningLow,
  runsOut,
  type DoseVerb,
  type Supply,
} from "@capshug/contracts/rules";

export interface Medicine {
  readonly verb: DoseVerb;
  readonly schedule: Schedule;
  readonly stock: number;
  readonly box: number;
}

export function supplyOf({ schedule, stock }: Medicine): Supply {
  return { stock, schedules: [schedule], status: "active", finished: false, lowStockDays: 7 };
}

export function packState(medicine: Medicine) {
  const supply = supplyOf(medicine);
  const left = Math.max(medicine.stock, 0);
  const { box, open, extraBoxes } = boxesOf(left, medicine.box);
  return {
    left,
    open,
    total: box,
    popped: box - open,
    rows: blisterRows(Math.ceil(box)),
    extraBoxes,
    low: isRunningLow(supply),
    runsOut: runsOut(supply),
  };
}
