import fs from "node:fs";
import path from "node:path";
import { test as base, expect } from "./fixtures";
import {
  AppShellPage,
  CommentsPage,
  DashboardPage,
  EntityPage,
  FormPage,
  KanbanPage,
} from "../pages";

/**
 * The `ui.deck:` display settings, and ticking a row of a dashboard checklist.
 * The spec adds a dashboard with two cards over the task list to the shared
 * project; only one of them is a checklist.
 */
const DECK_YAML = `
dashboards:
  mine:
    title: "Mine"
    cards:
      - title: "To do"
        list: todo
        display: table
        columns: [{ property: title }, { property: status }, { property: due }]
      - title: "Plain"
        list: tasks
        display: table
        columns: [{ property: title }, { property: status }]
ui:
  deck:
    boards:
      feature-board: { hide_card_ids: true }
    entity_page: { compact_header: true, comments_open: true }
    dot_colors: { purple: "#112233", green: "#24C067" }
    forms:
      feature: { template_label: "Kind of feature" }
    checklists:
      - { dashboard: mine, list: todo, property: status, done: done, date: due }
`;

const TODO_LIST = `lists:
  todo:
    entity_type: task
    title: "To do"
    columns:
      - property: title
      - property: status
      - property: due

`;

const LONG = "Een taak met een lange titel die op een telefoon over meerdere regels loopt zonder breuk";

function edit(file: string, from: string, to: string) {
  const text = fs.readFileSync(file, "utf8");
  if (!text.includes(from)) throw new Error(`${file} has no ${from}`);
  fs.writeFileSync(file, text.replace(from, () => to));
}

const test = base.extend({
  testProject: async ({ testProject }, use) => {
    const app = path.join(testProject, "app.yaml");
    edit(app, "\nlists:\n", `\n${TODO_LIST}`);
    fs.appendFileSync(app, DECK_YAML);
    edit(
      path.join(testProject, "schema.yaml"),
      "      assignee:\n        type: string\n      done:\n",
      "      assignee:\n        type: string\n      due:\n        type: date\n      done:\n",
    );
    edit(
      path.join(testProject, "entities/tasks/TASK-002.md"),
      "title: Refactor auth module\nstatus: draft\n",
      `title: ${LONG}\nstatus: in_progress\ndue: 2026-12-01\n`,
    );
    await use(testProject);
  },
});

test.describe("Dashboard checklist", () => {
  test("a tick is saved, stays in view and can be undone", async ({ appPage, api }) => {
    const dashboard = new DashboardPage(appPage);
    await dashboard.navigateNamed("mine");
    const box = dashboard.checklistBox("done", LONG);
    await expect(box).toBeEnabled();
    await expect(box).not.toBeChecked();

    expect(await dashboard.tickChecklistRow(LONG)).toBe(200);
    await expect(box).toBeChecked();
    expect((await api.getEntity("tasks", "TASK-002")).properties.status).toBe("done");

    expect(await dashboard.undoFromToast()).toBe(200);
    await expect(box).not.toBeChecked();
    expect((await api.getEntity("tasks", "TASK-002")).properties.status).toBe("in_progress");
  });

  test("Space ticks the focused row", async ({ appPage, api }) => {
    const dashboard = new DashboardPage(appPage);
    await dashboard.navigateNamed("mine");
    expect(await dashboard.tickChecklistRowByKeyboard("done", LONG)).toBe(200);
    await expect(dashboard.checklistBox("done", LONG)).toBeChecked();
    expect((await api.getEntity("tasks", "TASK-002")).properties.status).toBe("done");
  });

  test("a tick over someone else's change is refused and reverts", async ({ appPage, api }) => {
    const dashboard = new DashboardPage(appPage);
    await dashboard.navigateNamed("mine");
    const box = dashboard.checklistBox("done", LONG);
    await expect(box).toBeEnabled();
    await api.updateEntity("tasks", "TASK-002", { status: "approved" });

    expect(await dashboard.tickChecklistRow(LONG)).toBeGreaterThanOrEqual(400);
    await expect(dashboard.errorToast).toBeVisible();
    await expect(box).not.toBeChecked();
    expect((await api.getEntity("tasks", "TASK-002")).properties.status).toBe("approved");
  });

  test("a long title wraps between the box and the date, on a phone too", async ({ appPage }) => {
    const dashboard = new DashboardPage(appPage);
    await dashboard.navigateNamed("mine");
    await expect(dashboard.checklistRow(LONG)).toBeVisible();
    expect(await dashboard.checklistRowLayout(LONG)).toMatchObject({
      inOrder: true,
      dateInside: true,
      pageOverflow: 0,
    });

    await appPage.setViewportSize({ width: 375, height: 812 });
    const phone = await dashboard.checklistRowLayout(LONG);
    expect(phone).toMatchObject({ inOrder: true, dateInside: true, pageOverflow: 0 });
    expect(phone.titleLines).toBeGreaterThan(1);
  });
});

test.describe("ui.deck display settings", () => {
  test("the board hides card IDs; its dots take the colors in light mode only", async ({
    appPage,
  }) => {
    const shell = new AppShellPage(appPage);
    const kanban = new KanbanPage(appPage);
    await kanban.navigateToKanban("feature-board");
    await kanban.expectCardIds(false);
    await shell.chooseTheme("light");
    await kanban.expectColumnDot("Approved", "rgb(17, 34, 51)");
    await kanban.expectColumnDot("Done", "rgb(36, 192, 103)");
    await shell.chooseTheme("dark");
    await kanban.expectColumnDotNot("Approved", "rgb(17, 34, 51)");

    await kanban.navigateToKanban("bug-board");
    await kanban.expectCardIds(true);
  });

  test("the entity page has a compact header and open comments", async ({ appPage }) => {
    const entity = new EntityPage(appPage);
    const comments = new CommentsPage(appPage);
    await entity.navigateToEntity("feature", "FEAT-001");
    await entity.expectCompactHeader();
    await comments.expectPanelOpen(true);
    await entity.openCompactMenu();
    await entity.closeCompactMenu();
    await entity.clickEditIcon();
    await expect(appPage).toHaveURL(/\/form\/feature\/FEAT-001/);
  });

  test("the form names its template field", async ({ appPage }) => {
    const form = new FormPage(appPage);
    await form.navigateToCreateForm("feature");
    await form.expectTemplateLabel("Kind of feature");
  });
});
