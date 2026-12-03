import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Miniflare } from "miniflare";
import { afterAll } from "vitest";

process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "silent";

const persistPath = process.env.CODEMATE_TEST_D1_PATH;
if (!persistPath) throw new Error("Vitest did not provide the temporary D1 persistence path.");

const miniflare = new Miniflare({
  modules: true,
  script: 'export default { fetch() { return new Response("ok"); } };',
  d1Databases: { DB: "codemate-test-db" },
  d1Persist: persistPath,
});
const d1 = await miniflare.getD1Database("DB");
const initialized = await d1
  .prepare('SELECT name FROM sqlite_master WHERE type = ? AND name = ?')
  .bind("table", "User")
  .first<{ name: string }>();

if (!initialized) {
  const migration = await readFile(
    join(process.cwd(), "prisma", "d1-migrations", "0001_init.sql"),
    "utf8",
  );
  const statements = migration
    .replace(/^\s*--.*$/gm, "")
    .split(";")
    .map((statement) => statement.trim())
    .filter(Boolean);
  for (const statement of statements) await d1.prepare(statement).run();
}

globalThis.__codemateD1 = d1;
globalThis.__codemateMiniflare = miniflare;

afterAll(async () => {
  await globalThis.__codemateDb?.$disconnect();
  await miniflare.dispose();
  delete globalThis.__codemateDb;
  delete globalThis.__codemateD1;
  delete globalThis.__codemateMiniflare;
});
