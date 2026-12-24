import type { SendEmail } from "./resend.ts";

interface Statement {
  bind(...values: unknown[]): Statement;
}

export interface EmailDatabase {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<unknown>;
}

export function keptEmail(database: EmailDatabase): SendEmail {
  return async ({ to, subject, html, text }) => {
    await database.batch([
      database.prepare(
        "CREATE TABLE IF NOT EXISTS kept_emails (id INTEGER PRIMARY KEY, sent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, recipient TEXT NOT NULL, subject TEXT NOT NULL, text TEXT NOT NULL, html TEXT NOT NULL)",
      ),
      database.prepare("DELETE FROM kept_emails WHERE sent_at < datetime('now', '-7 days')"),
      database
        .prepare("INSERT INTO kept_emails (recipient, subject, text, html) VALUES (?, ?, ?, ?)")
        .bind(to, subject, text, html),
    ]);
  };
}
