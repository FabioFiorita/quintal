import { catalogKey } from "./catalog.pure.ts";

export interface AnvisaMedicine {
  readonly registrationNumber: string;
  readonly name: string;
  readonly normalizedName: string;
  readonly activeIngredient: string;
}

export interface AnvisaFile {
  readonly medicines: ReadonlyMap<string, AnvisaMedicine>;
  readonly bytes: number;
}

export class AnvisaFileError extends Error {}

export const anvisaFileEncoding = "windows-1252";

const columns = {
  name: "NOME_PRODUTO",
  registration: "NUMERO_REGISTRO_PRODUTO",
  status: "SITUACAO_REGISTRO",
  activeIngredient: "PRINCIPIO_ATIVO",
} as const;

const activeStatus = "Ativo";
const registrationNumber = /^\d{9}$/;

const quote = 34;
const separator = 59;
const newline = 10;
const carriageReturn = 13;

function recordReader(decode: (bytes: Uint8Array) => string) {
  let fields: string[] = [];
  let field = new Uint8Array(256);
  let length = 0;
  let quoted = false;
  let quoteSeen = false;
  let started = false;

  function append(bytes: Uint8Array) {
    if (length + bytes.length > field.length) {
      const larger = new Uint8Array(Math.max(field.length * 2, length + bytes.length));
      larger.set(field.subarray(0, length));
      field = larger;
    }
    field.set(bytes, length);
    length += bytes.length;
  }

  function finishField() {
    fields.push(decode(field.subarray(0, length)));
    length = 0;
    started = false;
  }

  return {
    read(chunk: Uint8Array, onRecord: (fields: string[]) => void) {
      let runStart = 0;
      for (let index = 0; index < chunk.length; index++) {
        const byte = chunk[index];
        if (quoted) {
          if (quoteSeen) {
            quoteSeen = false;
            if (byte === quote) {
              runStart = index;
              continue;
            }
            quoted = false;
          } else if (byte === quote) {
            append(chunk.subarray(runStart, index));
            quoteSeen = true;
            continue;
          } else {
            continue;
          }
        }
        if (byte === quote && !started) {
          quoted = true;
          started = true;
          runStart = index + 1;
        } else if (byte === separator || byte === newline) {
          finishField();
          if (byte === newline) {
            onRecord(fields);
            fields = [];
          }
        } else if (byte !== carriageReturn) {
          append(chunk.subarray(index, index + 1));
          started = true;
        }
      }
      if (quoted && !quoteSeen) append(chunk.subarray(runStart));
    },
    finish(onRecord: (fields: string[]) => void) {
      if (quoted && !quoteSeen) throw new AnvisaFileError("The file ends inside a quoted field.");
      if (started || fields.length > 0) {
        finishField();
        onRecord(fields);
      }
    },
  };
}

function plainText(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

function columnIndexes(header: readonly string[]) {
  const indexes = {
    name: header.indexOf(columns.name),
    registration: header.indexOf(columns.registration),
    status: header.indexOf(columns.status),
    activeIngredient: header.indexOf(columns.activeIngredient),
  };
  const missing = Object.entries(indexes).filter(([, index]) => index === -1);
  if (missing.length > 0) {
    throw new AnvisaFileError(
      `The file has no ${missing.map(([key]) => columns[key as keyof typeof columns]).join(", ")} column.`,
    );
  }
  return indexes;
}

export async function readAnvisaFile(body: ReadableStream<Uint8Array>): Promise<AnvisaFile> {
  const medicines = new Map<string, AnvisaMedicine>();
  const decoder = new TextDecoder(anvisaFileEncoding);
  const records = recordReader((bytes) => decoder.decode(bytes));
  const read = {
    header: null as { fields: number; indexes: ReturnType<typeof columnIndexes> } | null,
    bytes: 0,
    records: 0,
  };

  const onRecord = (fields: string[]) => {
    read.records += 1;
    if (read.header === null) {
      read.header = { fields: fields.length, indexes: columnIndexes(fields) };
      return;
    }
    const { indexes } = read.header;
    if (fields.length !== read.header.fields) {
      throw new AnvisaFileError(
        `Record ${read.records} has ${fields.length} fields instead of ${read.header.fields}.`,
      );
    }
    const registration = fields[indexes.registration]?.trim() ?? "";
    const name = plainText(fields[indexes.name] ?? "");
    const activeIngredient = plainText(fields[indexes.activeIngredient] ?? "");
    if (
      fields[indexes.status]?.trim() !== activeStatus ||
      !registrationNumber.test(registration) ||
      name === "" ||
      activeIngredient === ""
    ) {
      return;
    }
    medicines.set(registration, {
      registrationNumber: registration,
      name,
      normalizedName: catalogKey(name),
      activeIngredient,
    });
  };

  const reader = body.getReader();
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    read.bytes += chunk.value.byteLength;
    records.read(chunk.value, onRecord);
  }
  records.finish(onRecord);
  if (read.header === null) throw new AnvisaFileError("The file is empty.");
  return { medicines, bytes: read.bytes };
}

export interface CatalogChanges {
  readonly upserts: readonly AnvisaMedicine[];
  readonly removals: readonly string[];
}

export function catalogChanges(
  stored: ReadonlyMap<string, AnvisaMedicine>,
  latest: ReadonlyMap<string, AnvisaMedicine>,
): CatalogChanges {
  const upserts = [...latest.values()].filter((medicine) => {
    const before = stored.get(medicine.registrationNumber);
    return (
      before === undefined ||
      before.name !== medicine.name ||
      before.normalizedName !== medicine.normalizedName ||
      before.activeIngredient !== medicine.activeIngredient
    );
  });
  const removals = [...stored.keys()].filter((registration) => !latest.has(registration));
  return { upserts, removals };
}
