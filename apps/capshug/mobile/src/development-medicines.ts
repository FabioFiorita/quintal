import type { CreateMedicine, ScheduleInput } from "@capshug/contracts";
import type { LocalCapshugClient } from "@capshug/client/local";

const day = 86_400_000;
const minute = 60_000;

function localDay(offset: number) {
  const date = new Date(Date.now() + offset * day);
  return new Intl.DateTimeFormat("en-CA").format(date);
}

function minutesFromNow(minutes: number) {
  const date = new Date(Date.now() + minutes * minute);
  const pad = (value: number) => String(value).padStart(2, "0");
  return {
    date: new Intl.DateTimeFormat("en-CA").format(date),
    time: `${pad(date.getHours())}:${pad(Math.floor(date.getMinutes() / 5) * 5)}`,
  };
}

function startOfLocalDay(offset: number) {
  const date = new Date(Date.now() + offset * day);
  date.setHours(0, 0, 0, 0);
  return date.toISOString();
}

export async function addSampleMedicines(client: LocalCapshugClient) {
  const daily = (times: string[], amount = 1, startsOn = localDay(0)): ScheduleInput => ({
    id: client.newId(),
    kind: "times",
    startsOn,
    times: times.map((time) => ({ time, amount })),
    every: 1,
    unit: "day",
  });
  const asNeeded = (): ScheduleInput => ({
    id: client.newId(),
    kind: "as_needed",
    startsOn: localDay(0),
  });
  const add = (medicine: Omit<CreateMedicine, "id">) =>
    client.createMedicine({ id: client.newId(), ...medicine });
  const correct = (medicineId: string, count: number) =>
    client.recordStock(medicineId, { id: client.newId(), kind: "adjust", count });

  const losartana = await add({
    name: "Losartana",
    strength: "50 mg",
    form: "pill",
    color: "blue",
    stock: 30,
    schedules: [daily(["08:00"])],
  });
  await correct(losartana.id, 24);
  await add({
    name: "Metformina",
    strength: "850 mg",
    form: "pill",
    color: "green",
    stock: 9,
    schedules: [daily(["08:00", "20:00"])],
  });
  await add({
    name: "Amoxicilina",
    strength: "500 mg",
    form: "capsule",
    color: "orange",
    stock: 21,
    courseEndsAt: startOfLocalDay(7),
    schedules: [daily(["08:00", "16:00", "23:00"])],
  });
  const syrup = await add({
    name: "Xarope de guaco",
    form: "liquid",
    color: "teal",
    stock: 100,
    schedules: [daily(["08:00", "14:00", "20:00"], 5)],
  });
  await correct(syrup.id, 95);
  await add({
    name: "Pomada de calêndula",
    form: "cream",
    color: "pink",
    stock: 30,
    schedules: [asNeeded()],
  });
  await add({
    name: "Aerolin",
    strength: "100 mcg",
    form: "inhaler",
    color: "sky",
    stock: 200,
    schedules: [asNeeded()],
  });
  await add({
    name: "Vitamina D",
    strength: "2000 UI",
    form: "capsule",
    color: "amber",
    stock: 90,
    schedules: [daily(["09:00"])],
  });
  await add({
    name: "Dipirona",
    strength: "1 g",
    form: "pill",
    color: "red",
    schedules: [asNeeded()],
  });
  await add({
    name: "Omeprazol",
    strength: "20 mg",
    form: "capsule",
    color: "violet",
    stock: 0,
    schedules: [daily(["07:00"])],
  });
  const paused = await add({
    name: "Clonazepam",
    strength: "0,5 mg",
    form: "pill",
    color: "stone",
    stock: 20,
    schedules: [daily(["22:00"])],
  });
  await client.pauseMedicine(paused.id, { until: null });
  await add({
    name: "Prednisona",
    strength: "20 mg",
    form: "pill",
    color: "red",
    stock: 4,
    courseEndsAt: startOfLocalDay(0),
    schedules: [daily(["08:00"], 1, localDay(-5))],
  });
  await add({
    name: "Atenolol",
    strength: "25 mg",
    form: "pill",
    color: "pink",
    stock: 30,
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: localDay(0),
        times: [-180, -60, 120].map((minutes) => ({
          time: minutesFromNow(minutes).time,
          amount: 1,
        })),
        every: 1,
        unit: "day",
      },
    ],
  });
  const veryLate = minutesFromNow(-450);
  await add({
    name: "Paracetamol",
    strength: "750 mg",
    form: "pill",
    color: "sky",
    stock: 20,
    schedules: [
      {
        id: client.newId(),
        kind: "interval",
        startsOn: veryLate.date,
        everyHours: 8,
        first: { time: veryLate.time, amount: 1 },
      },
    ],
  });
  await add({
    name: "Losartana Potássica + Hidroclorotiazida 50 mg + 12,5 mg comprimidos revestidos",
    form: "pill",
    color: "violet",
    stock: 28,
    schedules: [daily(["08:00"])],
  });
}
