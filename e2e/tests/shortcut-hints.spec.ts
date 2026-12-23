import { test, expect } from "./fixtures";
import { EntityPage, ListPage } from "../pages";

/**
 * A button does not show its keyboard shortcut. A screen reader announces it
 * through `aria-keyshortcuts`, and the key still works.
 */
test.describe("Keyboard shortcuts on buttons", () => {
  test("the Edit button announces its key without showing it", async ({ appPage }) => {
    const list = new ListPage(appPage);
    await list.navigateToList("features");
    await list.openEntityPage(0);
    await expect(appPage).toHaveURL(/\/entity\//);

    const entity = new EntityPage(appPage);
    await expect(entity.editButton).toBeVisible();

    await expect(entity.editButton).toHaveAttribute("aria-keyshortcuts", /^e$/i);
    await expect(entity.editButton).toHaveText("Edit");
    await appPage.keyboard.press("e");
    await expect(appPage).toHaveURL(/\/form\//);
  });
});
