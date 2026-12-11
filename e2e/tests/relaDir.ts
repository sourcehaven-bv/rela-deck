import { execFileSync } from "child_process";
import * as fs from "fs";
import * as path from "path";

/** The rela module the specs borrow examples and tools from: RELA_DIR, or the
 *  module go.mod pins (../rela when a go.work file points there). */
export const RELA_DIR =
  process.env.RELA_DIR ||
  execFileSync(
    "go",
    ["list", "-m", "-f", "{{.Dir}}", "github.com/Sourcehaven-BV/rela"],
    { cwd: path.resolve(__dirname, "../.."), encoding: "utf-8" },
  ).trim();

/** Copies a directory out of the rela module. The module cache is read-only,
 *  so the copy is made writable. */
export function copyFromRela(rel: string, dest: string): void {
  fs.cpSync(path.join(RELA_DIR, rel), dest, { recursive: true });
  for (const entry of fs.readdirSync(dest, { recursive: true, withFileTypes: true })) {
    fs.chmodSync(path.join(entry.parentPath, entry.name), entry.isDirectory() ? 0o755 : 0o644);
  }
  fs.chmodSync(dest, 0o755);
}
