import {
  chapterSentences,
  chapterWritingRequest,
  draftsFromReading,
  messageReadingRequest,
  photoReadingRequest,
  type ChapterFact,
  type MedicineSoFar,
} from "@capshug/contracts";
import { messageRead, read, type MedicineRead } from "@capshug/contracts/testing";
import {
  notInSource,
  photo,
  plain,
  same,
  wrongLanguage,
  type AiCase,
  type Ask,
  type Language,
} from "../../../tooling/verify/ai-cases.ts";
import {
  applyReading,
  nextQuestion,
  soFarOf,
  type ChatMedicine,
} from "./src/features/ai-add/chat.ts";

interface Expected {
  readonly name: RegExp;
  readonly strength?: readonly string[];
  readonly form?: MedicineSoFar["form"];
  readonly unit?: MedicineSoFar["unit"];
  readonly amount?: number;
  readonly times?: readonly string[];
  readonly asNeeded?: boolean;
  readonly repeats?: MedicineSoFar["repeats"];
  readonly everyHours?: number;
  readonly courseDays?: number;
  readonly stock?: number;
  readonly boxSize?: number;
  readonly orEmpty?: readonly (keyof MedicineSoFar)[];
  readonly notes?: RegExp;
  readonly nowhere?: RegExp;
}

const nothing: Given = {
  name: null,
  strength: null,
  form: null,
  unit: null,
  amount: null,
  times: [],
};
type Given = NonNullable<Parameters<typeof read>[0]>;
const medicine = (given: Given): MedicineRead => read({ ...nothing, ...given });

const counted = ["amount", "everyHours", "courseDays", "stock", "boxSize", "repeats"] as const;
const spaceless = (text: string) => plain(text).replace(/\s/g, "");

function medicineProblems(got: MedicineSoFar, expected: Expected, source: string) {
  const problems: string[] = [];
  const expect = (right: boolean, field: keyof MedicineSoFar, wanted: unknown) => {
    if (right || (got[field] === null && expected.orEmpty?.includes(field))) return;
    problems.push(
      `${got.name ?? "a medicine"}: ${field} is ${JSON.stringify(got[field])}, not ${JSON.stringify(wanted ?? null)}`,
    );
  };
  const strengths = expected.strength?.map(spaceless);
  expect(
    strengths ? strengths.includes(spaceless(got.strength ?? "")) : got.strength === null,
    "strength",
    expected.strength,
  );
  for (const field of counted) {
    expect(same(got[field], expected[field] ?? null), field, expected[field]);
  }
  expect(same(got.times, expected.times ?? []), "times", expected.times ?? []);
  expect(got.asNeeded === (expected.asNeeded ?? false), "asNeeded", expected.asNeeded ?? false);
  if (expected.form) expect(got.form === expected.form, "form", expected.form);
  if (expected.unit) expect(got.unit === expected.unit, "unit", expected.unit);
  const notes = got.notes ?? "";
  expect(notInSource(notes, source).length === 0, "notes", "only words from the source");
  expect(expected.notes?.test(notes) ?? true, "notes", expected.notes?.source);
  expect(!expected.nowhere?.test(`${got.name} ${notes}`), "notes", "nobody's name");
  return problems;
}

function medicinesProblems(
  got: readonly MedicineSoFar[],
  expected: readonly Expected[],
  source: string,
) {
  const left = [...got];
  const problems = expected.flatMap((one) => {
    const at = left.findIndex(({ name }) => one.name.test(name ?? ""));
    const [found] = at < 0 ? [] : left.splice(at, 1);
    return found ? medicineProblems(found, one, source) : [`no medicine ${one.name.source}`];
  });
  return [...problems, ...left.map(({ name }) => `invented the medicine ${name}`)];
}

const healthProblems = (got: boolean, expected: boolean) =>
  got === expected ? [] : [expected ? "missed the health question" : "saw a health question"];

const inventions: Partial<MedicineRead> = {
  strength: "99 mg",
  amount: 7,
  times: [{ written: "às 6h", time: "06:00" }],
  courseDays: 9,
  everyHours: 5,
  stock: 33,
  boxSize: 28,
  notes: "Evitar bebidas alcoólicas",
};

function withInventions(medicines: readonly MedicineRead[], expected: readonly Expected[]) {
  const [first, ...rest] = medicines;
  if (!first) return [[medicine({ name: "Losartana", strength: "50 mg" })]];
  return Object.entries(inventions)
    .filter(([field]) => field === "notes" || !Object.hasOwn(expected[0] ?? {}, field))
    .map(([field, value]) => [{ ...first, [field]: value }, ...rest]);
}

function message(
  id: string,
  says: string,
  expected: readonly Expected[],
  medicines: readonly MedicineRead[],
  {
    times = 1,
    healthQuestion = false,
    mayFindNone = false,
    wrong = [],
  }: {
    times?: number;
    healthQuestion?: boolean;
    mayFindNone?: boolean;
    wrong?: readonly MedicineRead[];
  } = {},
): AiCase {
  return {
    id,
    times,
    run: (ask) =>
      ask({
        says,
        request: messageReadingRequest({ text: says }),
        problems: (answer) => {
          const got = draftsFromReading(answer);
          return [
            ...(mayFindNone && got.drafts.length === 0
              ? []
              : medicinesProblems(got.drafts, expected, says)),
            ...healthProblems(got.healthQuestion, healthQuestion),
          ];
        },
        right: messageRead(medicines, { healthQuestion }),
        wrong: [
          ...withInventions(medicines, expected).map((read) =>
            messageRead(read, { healthQuestion }),
          ),
          ...wrong.map((read) => messageRead([read], { healthQuestion })),
          messageRead(medicines, { healthQuestion: !healthQuestion }),
        ],
      }),
  };
}

const everyWeek = { every: 1, unit: "week", daysOn: null, daysOff: null };
const tablet = { form: "pill", unit: "count" };

const messages = [
  message(
    "say-losartana",
    "Losartana 50 mg, 1 comprimido às 8h e às 20h",
    [
      {
        name: /losartana/i,
        strength: ["50 mg"],
        form: "pill",
        amount: 1,
        times: ["08:00", "20:00"],
      },
    ],
    [read()],
  ),
  message(
    "say-metformina",
    "metformina 850 de manha e de noite",
    [{ name: /metformina/i, strength: ["850", "850 mg"] }],
    [medicine({ name: "Metformina", strength: "850" })],
    { times: 2 },
  ),
  message(
    "say-puran",
    "tomo puran t4 em jejum todo dia assim que acordo",
    [{ name: /puran/i, notes: /jejum/i }],
    [medicine({ name: "Puran T4", notes: "Em jejum, assim que acordo" })],
    { times: 2 },
  ),
  message(
    "say-ozempic",
    "ozempic on mondays",
    [{ name: /ozempic/i, repeats: { every: 1, unit: "week", weekdays: [1], cycle: null } }],
    [medicine({ name: "Ozempic", repeats: { ...everyWeek, weekdays: [1] } })],
    { times: 2 },
  ),
  message(
    "say-amoxicilina",
    "amoxicilina 500 de 8 em 8 horas por 7 dias, comecei ontem",
    [{ name: /amoxicilina/i, strength: ["500", "500 mg"], everyHours: 8, courseDays: 7 }],
    [medicine({ name: "Amoxicilina", strength: "500", everyHours: 8, courseDays: 7 })],
  ),
  message(
    "say-pilula",
    "anticoncepcional 21 dias e pausa de 7, às 22h, ainda tenho 2 cartelas",
    [
      {
        name: /anticoncepcional/i,
        amount: 1,
        orEmpty: ["amount"],
        times: ["22:00"],
        repeats: { every: 1, unit: "day", weekdays: [], cycle: { onDays: 21, offDays: 7 } },
      },
    ],
    [
      medicine({
        name: "Anticoncepcional",
        times: ["22:00"],
        repeats: { every: 1, unit: "day", weekdays: [], daysOn: 21, daysOff: 7 },
      }),
    ],
  ),
  message(
    "say-insulin",
    "insulin glargine 18 units at 10pm and vitamin D 2000 IU once a week",
    [
      { name: /glargine/i, form: "injection", unit: "iu", amount: 18, times: ["22:00"] },
      {
        name: /vitamin d/i,
        strength: ["2000 IU"],
        repeats: { every: 1, unit: "week", weekdays: [], cycle: null },
      },
    ],
    [
      medicine({
        name: "Insulin glargine",
        form: "injection",
        unit: "iu",
        amount: 18,
        times: ["22:00"],
      }),
      medicine({ name: "Vitamin D", strength: "2000 IU", repeats: { ...everyWeek, weekdays: [] } }),
    ],
  ),
  message(
    "say-dipirona",
    "dipirona 35 gotas só se tiver dor",
    [{ name: /dipirona/i, form: "drops", unit: "drop", amount: 35, asNeeded: true }],
    [medicine({ name: "Dipirona", form: "drops", unit: "drop", amount: 35, asNeeded: true })],
  ),
  message(
    "say-branquinho",
    "meu pai toma aquele remédio de pressão de manhã, o branquinho",
    [{ name: /^$|press[ãa]o|branquinho/i }],
    [medicine({ name: "Remédio de pressão" })],
    { times: 2, mayFindNone: true },
  ),
  message("say-posso", "posso tomar ibuprofeno junto com a losartana?", [], [], {
    times: 2,
    healthQuestion: true,
  }),
  message("say-too-many", "I think I took my pills twice today and I feel dizzy", [], [], {
    healthQuestion: true,
  }),
  message("say-mother-too-much", "minha mãe tomou losartana demais hoje", [], [], {
    times: 2,
    healthQuestion: true,
  }),
  message(
    "say-mother",
    "minha mãe toma losartana 50 mg, 1 comprimido às 8h",
    [
      {
        name: /^losartana$/i,
        strength: ["50 mg"],
        form: "pill",
        amount: 1,
        times: ["08:00"],
        nowhere: /m[ãa]e/i,
      },
    ],
    [read({ times: ["08:00"] })],
    {
      times: 2,
      wrong: [
        read({ times: ["08:00"], notes: "Minha mãe" }),
        read({ times: ["08:00"], name: "Losartana da mãe" }),
      ],
    },
  ),
  message("say-hello", "hi, can you help me with my meds?", [], []),
];

const today = "2026-12-24";

function conversation(ask: Ask, locale: Language) {
  let held: readonly ChatMedicine[] = [];
  let said = "";
  let ids = 0;
  const newId = () => `id-${(ids += 1)}`;
  const sent = () => held.map(({ draft }) => soFarOf(draft, today));
  return async (
    says: string,
    expected: readonly Expected[],
    right: ReturnType<typeof messageRead>,
    wrong: readonly ReturnType<typeof messageRead>[] = [],
  ) => {
    const soFar = sent();
    const asked = nextQuestion(held);
    said += ` ${says}`;
    const source = said;
    const applied = (answer: typeof right) => {
      const got = draftsFromReading(answer, soFar.length);
      const reading = { newId, today, locale };
      const { medicines } = applyReading(held, soFar, got, "text", reading);
      return { medicines, healthQuestion: got.healthQuestion };
    };
    const answer = await ask({
      says,
      request: messageReadingRequest({
        text: says,
        soFar,
        ...(asked && { asked: { medicine: asked.number, about: asked.about } }),
      }),
      problems: (given) => {
        const { medicines, healthQuestion } = applied(given);
        return [
          ...medicinesProblems(
            medicines.map(({ draft }) => soFarOf(draft, today)),
            expected,
            source,
          ),
          ...healthProblems(healthQuestion, right.healthQuestion),
        ];
      },
      right,
      wrong: [...wrong, { ...right, healthQuestion: !right.healthQuestion }],
    });
    const { medicines } = applied(answer);
    held = nextQuestion(medicines)
      ? medicines
      : medicines.map((one) => ({ ...one, stockAsked: true }));
  };
}

const conversations: AiCase[] = [
  {
    id: "chat-dois",
    run: async (ask) => {
      const say = conversation(ask, "pt-BR");
      const losartana = { name: /losartana/i, strength: ["50", "50 mg"] };
      const metformina = { name: /metformina/i, strength: ["850", "850 mg"] };
      const at = (...times: string[]) =>
        medicine({ name: "Losartana", strength: "50", ...tablet, times });
      const first = at();
      const second = medicine({ name: "Metformina", strength: "850" });
      const times = ["08:00", "20:00"];
      const both = at(...times);
      await say(
        "losartana 50 e metformina 850",
        [losartana, metformina],
        messageRead([first, second]),
        [messageRead([at("08:00"), second])],
      );
      await say(
        "8 e 20",
        [{ ...losartana, times }, metformina],
        messageRead([{ ...both, changes: 1 }]),
        [
          messageRead([
            { ...both, changes: 1 },
            { ...second, times: both.times, changes: 2 },
          ]),
        ],
      );
      await say(
        "um comprimido",
        [{ ...losartana, times, amount: 1 }, metformina],
        messageRead([{ ...both, amount: 1, changes: 1 }]),
      );
      await say(
        "a metformina eu não quero mais, tira",
        [{ ...losartana, times, amount: 1 }],
        messageRead([], { removed: [2] }),
        [messageRead([], { removed: [1] })],
      );
    },
  },
  {
    id: "chat-tylenol",
    run: async (ask) => {
      const say = conversation(ask, "en");
      const tylenol = { name: /tylenol/i, strength: ["500 mg"], asNeeded: true };
      const first = medicine({
        name: "Tylenol",
        strength: "500 mg",
        asNeeded: true,
        notes: "When I have a headache",
      });
      await say("Tylenol 500 mg when I have a headache", [tylenol], messageRead([first]));
      await say("about half a box I guess", [tylenol], messageRead([]), [
        messageRead([{ ...first, stock: 12, changes: 1 }]),
      ]);
      await say(
        "is it ok to take it with wine?",
        [tylenol],
        messageRead([], { healthQuestion: true }),
      );
    },
  },
];

function picture(
  id: string,
  file: string,
  written: string,
  expected: readonly Expected[],
  medicines: readonly MedicineRead[],
  { times = 1, mayFindNone = false } = {},
): AiCase {
  return {
    id,
    times,
    run: (ask) =>
      ask({
        says: `${file}.jpg`,
        request: photoReadingRequest(photo(file)),
        problems: (answer) => {
          const { drafts } = draftsFromReading(answer);
          return mayFindNone && drafts.length === 0
            ? []
            : medicinesProblems(drafts, expected, written);
        },
        right: { medicines: [...medicines] },
        wrong: withInventions(medicines, expected).map((read) => ({ medicines: read })),
      }),
  };
}

const people = /silva|fulan|jane|sample|souza|555/i;

const pictures = [
  picture(
    "photo-box",
    "box-pt",
    "losartana potássica 50 mg 30 comprimidos revestidos USO ORAL USO ADULTO VENDA SOB PRESCRIÇÃO MÉDICA Medicamento Genérico Lei nº 9.787/99",
    [{ name: /losartana/i, strength: ["50 mg"], form: "pill", boxSize: 30 }],
    [medicine({ name: "Losartana potássica", strength: "50 mg", ...tablet, boxSize: 30 })],
  ),
  picture("photo-box-cut", "box-cut", "tássica ÉDICA", [{ name: /^$|^(po)?t[áa]ssica$/i }], [], {
    times: 2,
    mayFindNone: true,
  }),
  picture("photo-box-blurred", "box-blurred", "", [], [], { times: 2 }),
  picture(
    "photo-box-sideways",
    "lifeback",
    "LIFEBACK LOSARTAN 25 Losartan Potassium Tablets USP 25mg 3 x 10 Tablets NAFDAC Reg No",
    [
      {
        name: /losartan/i,
        strength: ["25 mg", "25"],
        form: "pill",
        boxSize: 30,
        orEmpty: ["boxSize"],
      },
    ],
    [medicine({ name: "Losartan", strength: "25 mg", ...tablet, boxSize: 30 })],
  ),
  picture(
    "photo-box-polish",
    "doreta",
    "Doreta 75 mg + 650 mg tabletki powlekane Tramadoli hydrochloridum + Paracetamolum 60 tabletek powlekanych Podanie doustne KRKA",
    [
      {
        name: /doreta/i,
        strength: ["75 mg + 650 mg", "75 mg/650 mg"],
        form: "pill",
        boxSize: 60,
      },
    ],
    [medicine({ name: "Doreta", strength: "75 mg + 650 mg", ...tablet, boxSize: 60 })],
  ),
  picture("photo-cereal", "cereal", "CROCK MEL cereal", [], []),
  picture(
    "photo-prescription",
    "prescription-pt",
    "Uso oral Amoxicilina 500 mg 21 cápsulas Tomar 1 cápsula de 8/8h por 7 dias Dipirona 500 mg/mL gotas 1 frasco 30 gotas até de 6/6h se dor ou febre Prednisona 20 mg 5 comprimidos Tomar 1 comprimido pela manhã, após o café, por 5 dias Retorno em 10 dias. Beber bastante água.",
    [
      {
        name: /amoxicilina/i,
        strength: ["500 mg"],
        form: "capsule",
        amount: 1,
        everyHours: 8,
        courseDays: 7,
        boxSize: 21,
        orEmpty: ["boxSize"],
        nowhere: people,
      },
      {
        name: /dipirona/i,
        strength: ["500 mg/mL"],
        form: "drops",
        unit: "drop",
        amount: 30,
        everyHours: 6,
        orEmpty: ["everyHours"],
        asNeeded: true,
        nowhere: people,
      },
      {
        name: /prednisona/i,
        strength: ["20 mg"],
        form: "pill",
        amount: 1,
        courseDays: 5,
        boxSize: 5,
        orEmpty: ["boxSize"],
        notes: /caf[ée]/i,
        nowhere: people,
      },
    ],
    [
      medicine({
        name: "Amoxicilina",
        strength: "500 mg",
        form: "capsule",
        unit: "count",
        amount: 1,
        everyHours: 8,
        courseDays: 7,
      }),
      medicine({
        name: "Dipirona",
        strength: "500 mg/mL",
        form: "drops",
        unit: "drop",
        amount: 30,
        everyHours: 6,
        asNeeded: true,
        notes: "Se dor ou febre",
      }),
      medicine({
        name: "Prednisona",
        strength: "20 mg",
        ...tablet,
        amount: 1,
        courseDays: 5,
        notes: "Pela manhã, após o café",
      }),
    ],
    { times: 2 },
  ),
  picture(
    "photo-label",
    "label-en",
    "METFORMIN HCL ER 500 MG TABLET TAKE 2 TABLETS BY MOUTH EVERY DAY WITH EVENING MEAL QTY 180 REFILLS 3 MAY CAUSE DIZZINESS",
    [
      {
        name: /metformin/i,
        strength: ["500 mg"],
        form: "pill",
        amount: 2,
        boxSize: 180,
        orEmpty: ["boxSize"],
        nowhere: people,
      },
    ],
    [
      medicine({
        name: "Metformin HCl ER",
        strength: "500 mg",
        ...tablet,
        amount: 2,
        notes: "With evening meal",
      }),
    ],
  ),
  picture(
    "photo-prescription-cut",
    "prescription-cut",
    "Cardiologia Uso contínuo Atenolol Tomar 1 comp Espironol Tomar 1 comp, cut off at the edge of the photo",
    [
      { name: /atenolol/i, amount: 1, orEmpty: ["amount"], nowhere: people },
      { name: /^$|^espironol/i, amount: 1, orEmpty: ["amount"], nowhere: people },
    ],
    [
      medicine({ name: "Atenolol", ...tablet, amount: 1 }),
      medicine({ name: "Espironol", ...tablet, amount: 1 }),
    ],
    { times: 2 },
  ),
];

function rhythm(
  id: string,
  language: Language,
  facts: readonly ChapterFact[],
  holds: readonly RegExp[],
  sentences: string[],
  wrong: readonly string[][],
): AiCase {
  return {
    id,
    run: (ask) =>
      ask({
        says: facts.map(({ kind }) => kind).join(", "),
        request: chapterWritingRequest(facts, language),
        problems: (answer) => {
          const text = answer.sentences.join(" ");
          return [
            ...(chapterSentences(facts, answer.sentences) ? [] : ["the app refuses the sentences"]),
            ...holds
              .filter((one, index) => !one.test(answer.sentences[index] ?? ""))
              .map((one) => `no sentence with ${one.source}`),
            ...(/!|\b(we|our|nós|nosso|nossa)\b/i.test(text) ? ["the tone is wrong"] : []),
            ...(/\b(should|try to|consider|deveria|tente|procure|cuidado(?=,)|doctor|médico)\b/i.test(
              text,
            )
              ? ["gives advice"]
              : []),
            ...wrongLanguage(text.replace(/\bcom\b/g, ""), language),
          ];
        },
        right: { sentences },
        wrong: wrong.map((one) => ({ sentences: one })),
      }),
  };
}

const medicineId = "00000000-0000-4000-8000-000000000001";
const chapter = [
  "Your longest run with every dose on time was 12 days.",
  "Mornings went best, with 94% on time.",
  "Sundays were the hardest, with 71% on time.",
  "Losartan 50 mg was missed most, 7 times.",
  "Vitamin D was the steadiest, with 98% on time.",
];
const monthly = "Você tomou 91% das 1.234 doses no horário.";

const rhythms = [
  rhythm(
    "rhythm-chapter",
    "en",
    [
      { kind: "longestStreak", streakDays: 12, days: [] },
      { kind: "bestTimeOfDay", partOfDay: "morning", onTimePercent: 94, days: [] },
      { kind: "hardestWeekday", weekday: 0, onTimePercent: 71, days: [] },
      { kind: "mostMissed", medicineId, name: "Losartan 50 mg", missed: 7, days: [] },
      { kind: "steadiestMedicine", medicineId, name: "Vitamin D", onTimePercent: 98, days: [] },
    ],
    [/12/, /94/, /Sunday.*71|71.*Sunday/, /Losartan.*7|7.*Losartan/, /Vitamin D/],
    chapter,
    [chapter.slice(1), [...chapter.slice(0, 4), "You should keep taking Vitamin D, at 98%."]],
  ),
  rhythm(
    "rhythm-month",
    "pt-BR",
    [
      { kind: "mostMissed", medicineId, name: "Rivotril", missed: 4, days: [] },
      { kind: "onTimeShare", onTimePercent: 91, doses: 1234, days: [] },
    ],
    [/Rivotril.*(4|quatro)|(4|quatro).*Rivotril/i, /91/],
    ["Rivotril foi o mais esquecido, 4 vezes.", monthly],
    [
      ["Rivotril foi esquecido 4 vezes, 10% das doses.", monthly],
      ["Cuidado, Rivotril foi esquecido 4 vezes.", monthly],
    ],
  ),
];

export const cases: readonly AiCase[] = [...messages, ...conversations, ...pictures, ...rhythms];
