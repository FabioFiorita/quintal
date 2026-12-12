import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, URL } from "node:url";
import { emptyTestDatabase } from "@quintal/api/testing";
import { expect, test } from "vitest";

const migrations = fileURLToPath(new URL("../../../migrations/", import.meta.url));
const files = (await readdir(migrations)).filter((file) => file.endsWith(".sql")).sort();
const boxSizeFile = files.find((file) => file.endsWith("_box_size.sql"));

async function statementsOf(file: string) {
  const sql = await readFile(join(migrations, file), "utf8");
  return sql.split("--> statement-breakpoint").filter((statement) => statement.trim());
}

type Movement = ({ refill: number } | { adjust: number } | { taken: number }) & {
  byImport?: true;
};

const importedAt = "2026-12-01T00:00:00.000Z";
const later = "2026-12-02T00:00:00.000Z";

async function boxSizesAfter(medicines: { movements: Movement[]; countsStock?: boolean }[]) {
  expect(boxSizeFile, "the box size migration").toBeDefined();
  const database = emptyTestDatabase<D1Database>();
  try {
    for (const file of files.filter((name) => name < boxSizeFile!)) {
      await database.migrate(await statementsOf(file));
    }
    const { db } = database;
    const rows = [
      db.prepare(
        "INSERT INTO user (id, name, email, created_at, updated_at) VALUES ('account', '', 'ana@example.com', 0, 0)",
      ),
      db
        .prepare(
          "INSERT INTO people (id, account_id, name, is_self, time_zone, created_at, updated_at) VALUES ('person', 'account', '', 1, 'America/Sao_Paulo', ?1, ?1)",
        )
        .bind(importedAt),
    ];
    if (medicines.some(({ movements }) => movements.some(({ byImport }) => byImport))) {
      rows.push(
        db
          .prepare("INSERT INTO legacy_imports VALUES ('account', ?1, '4.2.0', 1, 1, 0, 0, 0)")
          .bind(importedAt),
      );
    }
    let sequence = 0;
    for (const [index, { movements, countsStock = true }] of medicines.entries()) {
      const medicineId = `medicine-${index}`;
      rows.push(
        db
          .prepare(
            "INSERT INTO medicines (id, person_id, name, form, unit, color, notes, status, alert, low_stock_days, counts_stock, created_via, version, created_at, updated_at) VALUES (?1, 'person', 'Losartana', 'pill', 'count', 'blue', '', 'active', 'notification', 7, ?2, 'manual', 1, ?3, ?3)",
          )
          .bind(medicineId, countsStock ? 1 : 0, importedAt),
      );
      for (const movement of movements) {
        sequence += 1;
        const [kind, quantity] =
          "taken" in movement
            ? ["dose", -movement.taken]
            : "refill" in movement
              ? ["refill", movement.refill]
              : ["adjust", movement.adjust];
        rows.push(
          db
            .prepare(
              "INSERT INTO stock_movements (sequence, id, medicine_id, kind, quantity, occurred_at, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)",
            )
            .bind(
              sequence,
              `movement-${sequence}`,
              medicineId,
              kind,
              quantity,
              movement.byImport ? importedAt : later,
            ),
        );
      }
    }
    await db.batch(rows);
    await database.migrate(await statementsOf(boxSizeFile!));
    const { results } = await db
      .prepare("SELECT box_size AS boxSize FROM medicines ORDER BY id")
      .all<{ boxSize: number | null }>();
    return results.map(({ boxSize }) => boxSize);
  } finally {
    await database.dispose();
  }
}

async function boxSizeAfter(movements: Movement[], countsStock = true) {
  const [boxSize] = await boxSizesAfter([{ movements, countsStock }]);
  return boxSize;
}

test("an imported medicine's box is what it had at the import, however many doses its history replayed", async () => {
  expect(
    await boxSizesAfter([
      {
        movements: [
          { adjust: 150, byImport: true },
          { taken: 120, byImport: true },
        ],
      },
      {
        movements: [
          { adjust: 290, byImport: true },
          { refill: 30, byImport: true },
          { taken: 300, byImport: true },
        ],
      },
      {
        movements: [
          { adjust: 13, byImport: true },
          { refill: 133, byImport: true },
          { adjust: -136, byImport: true },
          { taken: 1 },
        ],
      },
    ]),
  ).toEqual([30, 20, 10]);
});

test("after the import, doses and corrections down keep the imported box, and a correction up grows it", async () => {
  const imported: Movement[] = [
    { adjust: 40, byImport: true },
    { taken: 10, byImport: true },
  ];
  expect(await boxSizeAfter([...imported, { taken: 3 }, { adjust: -2 }])).toBe(30);
  expect(await boxSizeAfter([...imported, { taken: 3 }, { adjust: 8 }])).toBe(35);
});

test("a refill after the import starts a new box", async () => {
  expect(
    await boxSizeAfter([
      { adjust: 150, byImport: true },
      { taken: 120, byImport: true },
      { taken: 25 },
      { refill: 30 },
      { taken: 2 },
    ]),
  ).toBe(35);
});

test("a correction by hand keeps the box it was made in, down or up", async () => {
  expect(await boxSizeAfter([{ refill: 30 }, { taken: 2 }, { adjust: -3 }])).toBe(30);
  expect(await boxSizeAfter([{ refill: 30 }, { taken: 2 }, { adjust: 5 }])).toBe(33);
  expect(await boxSizeAfter([{ refill: 30 }, { adjust: -3 }, { taken: 1 }, { adjust: 2 }])).toBe(
    30,
  );
});

test("with no refill ever, the box counts from the opening amount", async () => {
  expect(await boxSizeAfter([{ adjust: 20 }, { taken: 3 }, { adjust: -10 }])).toBe(20);
  expect(await boxSizeAfter([{ adjust: 8.5 }, { taken: 0.25 }])).toBe(8.5);
});

test("a medicine with nothing left, never counted, or not counting has no box size", async () => {
  expect(
    await boxSizesAfter([
      {
        movements: [
          { adjust: 40, byImport: true },
          { taken: 40, byImport: true },
        ],
      },
      { movements: [] },
      { movements: [{ refill: 30, byImport: true }, { adjust: -3 }], countsStock: false },
    ]),
  ).toEqual([null, null, null]);
});
