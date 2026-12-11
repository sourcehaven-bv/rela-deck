import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { test } from "./fixtures";
import { copyFromRela } from "./relaDir";

export { expect } from "./fixtures";


/**
 * The record-grid example as the test project: mutable record types, two
 * `grids:` and their owner entities. Each test gets its own copy.
 */
export const gridTest = test.extend({
  // eslint-disable-next-line no-empty-pattern
  testProject: async ({}, use) => {
    const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "rela-e2e-grid-"));
    copyFromRela("examples/record-grid", dir);
    await use(dir);
    fs.rmSync(dir, { recursive: true, force: true });
  },
});
