import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export default async function setup(): Promise<() => void> {
  const persistPath = mkdtempSync(join(tmpdir(), "codemate-d1-tests-"));
  process.env.CODEMATE_TEST_D1_PATH = persistPath;

  return () => {
    rmSync(persistPath, { recursive: true, force: true });
  };
}
