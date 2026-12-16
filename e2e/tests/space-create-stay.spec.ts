import fs from "node:fs";
import path from "node:path";
import { test as base, expect } from "./fixtures";
import { SpacesPage } from "../pages";

/**
 * `after_create: stay` (TKT-OXH83V): an item created from the space's Create
 * menu leaves the user on the page, which refreshes to show it. A toast names
 * the item and opens it on request.
 */
const SPACE_YAML = `spaces:
  - id: work
    label: "Work"
    create: [task]
    after_create: stay
    navigation:
      - label: "Tasks"
        list: tasks
`;

const test = base.extend({
  testProject: async ({ testProject }, use) => {
    const file = path.join(testProject, "app.yaml");
    const yaml = fs.readFileSync(file, "utf8");
    const at = yaml.indexOf("\nnavigation:\n");
    if (at < 0) throw new Error("fixture app.yaml has no navigation:");
    fs.writeFileSync(file, yaml.slice(0, at + 1) + SPACE_YAML);
    await use(testProject);
  },
});

test.describe("Create menu with after_create: stay", () => {
  test("stays on the list, shows the new row and opens it from the toast", async ({ appPage, serverUrl }) => {
    const spaces = new SpacesPage(appPage);
    await appPage.goto(`${serverUrl}/s/work/list/tasks`);
    const title = "Stays on the list";
    const id = await spaces.saveFromMenu("Task", "tasks", title);

    await expect(appPage).toHaveURL(/\/s\/work\/list\/tasks$/);
    await expect(spaces.listRow(title)).toBeVisible();
    await expect(spaces.successToast(title)).toBeVisible();

    await spaces.openFromToast(title);
    await expect(appPage).toHaveURL(new RegExp(`/entity/task/${id}$`));
  });
});
