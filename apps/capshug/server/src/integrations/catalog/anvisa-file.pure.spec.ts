import { describe, expect, test } from "vitest";
import { AnvisaFileError, readAnvisaFile } from "./anvisa-file.pure.ts";
import {
  anvisaFileText,
  anvisaRows,
  anvisaSample,
  anvisaSampleMedicines,
  streamOf,
  windows1252,
} from "./testing.ts";

async function medicinesIn(bytes: Uint8Array, chunkSize?: number) {
  const file = await readAnvisaFile(streamOf(bytes, chunkSize));
  return [...file.medicines.values()].sort((first, second) =>
    first.registrationNumber.localeCompare(second.registrationNumber),
  );
}

describe("reading Anvisa's open-data medicines file", () => {
  test("keeps each active registration once, with its name and active ingredient", async () => {
    expect(await medicinesIn(windows1252(anvisaFileText(anvisaSample)))).toEqual(
      anvisaSampleMedicines,
    );
  });

  test("reads the same medicines whatever size the downloaded chunks are", async () => {
    const bytes = windows1252(anvisaFileText(anvisaSample));
    for (const chunkSize of [1, 2, 3, 7, 64]) {
      expect(await medicinesIn(bytes, chunkSize)).toEqual(anvisaSampleMedicines);
    }
  });

  test("counts every byte it read", async () => {
    const bytes = windows1252(anvisaFileText(anvisaSample));
    expect((await readAnvisaFile(streamOf(bytes, 5))).bytes).toBe(bytes.length);
  });

  test("reads quoted line breaks, doubled quotes and Windows line endings", async () => {
    const rows = [
      '"MEDICAMENTO";"DOSE ""FORTE""";"01/01/2020";"Novo";123456789;"012030";"1";"X";"1 - Y";"Ativo";"ácido\nacetilsalicílico"',
      anvisaRows.tylenol,
    ];
    const text = anvisaFileText(rows).replaceAll(/(?<=")\n/g, "\r\n");
    expect(await medicinesIn(windows1252(text), 1)).toEqual([
      {
        registrationNumber: "123456789",
        name: 'DOSE "FORTE"',
        normalizedName: 'dose "forte"',
        activeIngredient: "ácido acetilsalicílico",
      },
      {
        registrationNumber: "157211214",
        name: "TYLENOL",
        normalizedName: "tylenol",
        activeIngredient: "paracetamol",
      },
    ]);
  });

  test("skips registrations that aren't nine digits", async () => {
    const rows = [
      anvisaRows.tylenol.replace(";157211214;", ";15721121;"),
      anvisaRows.tylenol.replace(";157211214;", ";1572112140001;"),
      anvisaRows.tylenol.replace(";157211214;", ";15721121A;"),
    ];
    expect(await medicinesIn(windows1252(anvisaFileText(rows)))).toEqual([]);
  });

  test("refuses a file whose columns changed", async () => {
    const header = anvisaFileText([]).trim().replace("SITUACAO_REGISTRO", "SITUACAO");
    await expect(
      readAnvisaFile(streamOf(windows1252(anvisaFileText(anvisaSample, header)))),
    ).rejects.toThrow(new AnvisaFileError("The file has no SITUACAO_REGISTRO column."));
  });

  test("refuses a file cut off in the middle of a record", async () => {
    const text = anvisaFileText(anvisaSample);
    const cutInsideQuotes = text.slice(0, text.indexOf("TANECROPHYL") + 4);
    const cutBetweenFields = text.slice(0, text.lastIndexOf(";"));
    await expect(readAnvisaFile(streamOf(windows1252(cutInsideQuotes)))).rejects.toThrow(
      AnvisaFileError,
    );
    await expect(readAnvisaFile(streamOf(windows1252(cutBetweenFields)))).rejects.toThrow(
      AnvisaFileError,
    );
  });

  test("refuses an empty file", async () => {
    await expect(readAnvisaFile(streamOf(new Uint8Array()))).rejects.toThrow(AnvisaFileError);
  });
});
