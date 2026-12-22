import { messageRead, read } from "@capshug/contracts/testing";
import { beforeEach, describe, expect, test } from "vitest";
import type { CapshugClient } from "../../../client.ts";
import type { CapshugClientSources, DraftModelControls } from "../../medicines/adapters/local.ts";
import {
  daily,
  rejectsWith,
  saoPaulo,
  sequentialIds,
  start,
} from "../../medicines/adapters/testing.ts";

export interface DraftingClient {
  client: CapshugClient;
  ai: DraftModelControls;
}

const sentence = "Losartana 50 mg, 1 comprimido às 8h e às 20h";
const boxPhoto = { mimeType: "image/jpeg", data: "/9j/4AAQSkZJRg==" } as const;

export function testCapshugDrafts(
  name: string,
  freshClient: (sources: CapshugClientSources) => Promise<DraftingClient>,
) {
  describe(name, () => {
    const clock = { now: start };
    let client: CapshugClient;
    let ai: DraftModelControls;

    beforeEach(async () => {
      clock.now = start;
      ({ client, ai } = await freshClient({
        now: () => clock.now,
        newId: sequentialIds(),
        timeZone: () => saoPaulo,
      }));
    });

    test("ADD-2: a typed sentence comes back as a draft to confirm, and nothing is saved", async () => {
      ai.answer(messageRead([read()]));
      expect(await client.draftMedicines({ text: sentence })).toEqual({
        drafts: [
          {
            name: "Losartana",
            strength: "50 mg",
            form: "pill",
            unit: "count",
            amount: 1,
            times: ["08:00", "20:00"],
            asNeeded: false,
            repeats: null,
            everyHours: null,
            courseDays: null,
            boxSize: null,
            stock: null,
            notes: null,
            activeIngredient: "losartana",
            catalogCode: expect.stringMatching(/^\d{9}$/),
            changes: null,
          },
        ],
        removed: [],
        healthQuestion: false,
      });
      expect(await client.listMedicines()).toEqual([]);
    });

    test("ADD-12 and MPG-2: Losartana Potássica 50 mg is matched in the catalog, and once saved links to its leaflet", async () => {
      ai.answer(messageRead([read({ name: "Losartana Potássica" })]));
      const [draft] = (await client.draftMedicines({ text: "Losartana Potássica 50 mg" })).drafts;
      expect(draft).toMatchObject({
        name: "Losartana Potássica",
        strength: "50 mg",
        activeIngredient: "losartana",
        catalogCode: expect.stringMatching(/^\d{9}$/),
      });
      const made = await client.createMedicine({
        id: client.newId(),
        name: draft!.name!,
        strength: draft!.strength,
        activeIngredient: draft!.activeIngredient,
        catalogCode: draft!.catalogCode,
        form: "pill",
        createdVia: "text",
        schedules: [daily(client.newId(), draft!.times)],
      });
      expect(await client.medicineInfo(made.id)).toEqual({
        activeIngredient: "losartana",
        catalogCode: draft!.catalogCode,
        leafletUrl: `https://consultas.anvisa.gov.br/#/bulario/q/?numeroRegistro=${draft!.catalogCode}`,
      });
    });

    test("ADD-1 and ADD-4: a prescription photo gives one draft per medicine", async () => {
      ai.answer(
        messageRead([
          read(),
          read({ name: "Metformina", strength: "850 mg", times: ["07:00", "19:00"] }),
          read({ name: "Insulina", form: "injection", unit: "iu", amount: 10, times: ["22:00"] }),
        ]),
      );
      const { drafts } = await client.draftMedicines({ photo: boxPhoto });
      expect(drafts.map(({ name, unit, amount }) => ({ name, unit, amount }))).toEqual([
        { name: "Losartana", unit: "count", amount: 1 },
        { name: "Metformina", unit: "count", amount: 1 },
        { name: "Insulina", unit: "iu", amount: 10 },
      ]);
    });

    test("ADD-5 and ADD-8: what couldn't be read stays empty, and a wrong unit follows the form", async () => {
      ai.answer(
        messageRead([
          read({ amount: null, times: [] }),
          read({ name: "Xarope", form: "liquid", unit: "count", times: ["8:00", "25:00"] }),
          read({ name: null, strength: null, form: "a box", unit: null, amount: 0, times: [] }),
        ]),
      );
      const { drafts } = await client.draftMedicines({ text: "Losartana e xarope" });
      expect(drafts).toMatchObject([
        { name: "Losartana", amount: null, times: [] },
        { name: "Xarope", form: "liquid", unit: "ml", times: ["08:00"] },
      ]);
      expect(drafts).toHaveLength(2);
    });

    test("a correction comes back as a change to the medicine so far, with nothing saved", async () => {
      ai.answer(
        messageRead([read()]),
        messageRead([{ ...read({ times: ["09:00"] }), changes: 1 }]),
      );
      await client.draftMedicines({ text: sentence });
      const corrected = await client.draftMedicines({
        text: "na verdade é às 9h",
        soFar: [{ ...read(), form: "pill", unit: "count", repeats: null }],
      });
      expect(corrected.drafts).toMatchObject([{ changes: 1, times: ["09:00"] }]);
      expect(await client.listMedicines()).toEqual([]);
    });

    test("ADD-6: past the monthly limit the draft is refused with the date it resets", async () => {
      ai.limitTo(2);
      ai.answer(messageRead([read()]), messageRead([read()]), messageRead([read()]));
      await client.draftMedicines({ text: sentence });
      await client.draftMedicines({ text: sentence });
      const refused = client.draftMedicines({ text: sentence });
      await rejectsWith(refused, 429, "ai_limit_reached");
      await expect(refused).rejects.toMatchObject({ resetsAt: "2027-01-01T00:00:00.000Z" });
      clock.now = "2027-01-01T00:00:00.000Z";
      expect((await client.draftMedicines({ text: sentence })).drafts).toHaveLength(1);
    });

    test("a model failure is ai_failed and doesn't use up the allowance", async () => {
      ai.limitTo(1);
      ai.breakDown(true);
      await rejectsWith(client.draftMedicines({ text: sentence }), 503, "ai_failed");
      ai.breakDown(false);
      ai.answer({ medicines: [{ name: "Losartana" }] }, messageRead([read()]));
      await rejectsWith(client.draftMedicines({ text: sentence }), 503, "ai_failed");
      expect((await client.draftMedicines({ text: sentence })).drafts).toHaveLength(1);
    });

    test("asks for a sentence or a photo, not both", async () => {
      ai.answer(messageRead([read()]));
      await rejectsWith(client.draftMedicines({ text: "  " }), 400, "invalid_input");
      await rejectsWith(
        client.draftMedicines({ text: sentence, photo: boxPhoto } as never),
        400,
        "invalid_input",
      );
    });
  });
}
