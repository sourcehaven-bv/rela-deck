import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect } from './fixtures';
import { PalettePage } from '../pages';

/**
 * Quick capture from the command palette (TKT-912LF9). The spec adds its own
 * forms, list and targets to a copy of the shared project.
 */
const FORMS = `
forms:
  quick_task:
    entity_type: task
    title: "Quick task"
    fields:
      - property: title
      - property: status
        default: approved
    relations:
      - relation: implements
        default: FEAT-001
      - relation: fixes
  quick_bug:
    entity_type: bug
    title: "Quick bug"
    fields:
      - property: title
`;

const LISTS = `
lists:
  inbox:
    entity_type: task
    title: "Inbox"
    columns:
      - property: title
    assign:
      relations: { fixes: BUG-001 }
`;

const TARGETS = `
ui:
  deck:
    quick_entry:
      targets:
        - { prefix: task, form: quick_task, list: inbox }
        - { prefix: bug, form: quick_bug }
`;

const NO_BUGS_ACL = `roles:
  worker:
    create: [task]
    read: ["*"]
    update: ["*"]
assignments:
  e2e@example.com: worker
`;

const test = base.extend({
  testProject: async ({ testProject }, use) => {
    const file = path.join(testProject, 'app.yaml');
    const text = fs.readFileSync(file, 'utf8');
    const edited = text.replace('\nforms:\n', () => FORMS).replace('\nlists:\n', () => LISTS);
    fs.writeFileSync(file, edited + TARGETS);
    await use(testProject);
  },
});

const testNoBugs = test.extend({
  testProject: async ({ testProject }, use) => {
    fs.writeFileSync(path.join(testProject, 'acl.yaml'), NO_BUGS_ACL);
    await use(testProject);
  },
});

test('creates from a prefix with the form and list defaults', async ({ appPage, api }) => {
  const palette = new PalettePage(appPage);
  await palette.openSearch();
  await palette.type('task: Call the bank');
  await expect(palette.row('Create Task: Call the bank')).toBeVisible();

  const created = appPage.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().endsWith('/api/v1/tasks')
  );
  await palette.press('Enter');
  const { id } = (await (await created).json()) as { id: string };
  await expect(palette.toast('Created Call the bank.')).toBeVisible();
  await expect(palette.dialog).toBeHidden();

  expect(await api.getEntity('tasks', id)).toMatchObject({
    properties: { title: 'Call the bank', status: 'approved' },
    relations: { implements: ['FEAT-001'], fixes: ['BUG-001'] },
  });
});

test('q creates without a prefix, and Shift+Enter opens the filled form', async ({ appPage }) => {
  const palette = new PalettePage(appPage);
  await palette.openCreate();
  await palette.type('Water the plants');
  await expect(palette.row('Create Bug: Water the plants')).toBeVisible();
  await palette.press('Shift+Enter');
  await expect(palette.formDialog).toBeVisible();
  await expect(palette.formDialog).toContainText('New Task');
  await expect(palette.formField('title')).toHaveValue('Water the plants');

  await palette.formField('title').press('Escape');
  await expect(palette.discardPrompt).toContainText('Your input will be lost');
});

test('finds lists and pages of the sidebar and opens them', async ({ appPage }) => {
  const palette = new PalettePage(appPage);
  await palette.openSearch();
  await palette.type('bug');
  await expect(palette.group('New')).toContainText('New Bug');
  await expect(palette.group('Pages')).toContainText('Bug Board');
  await palette.press('ArrowDown');
  await palette.press('Enter');
  await expect(appPage).toHaveURL(/\/list\/bugs/);
});

test('/quick creates in place and takes the next one', async ({ appPage }) => {
  const palette = new PalettePage(appPage);
  await palette.openQuickPage();
  await palette.type('bug: Typo in footer');
  await palette.press('Enter');
  await expect(palette.toast('Created Typo in footer.')).toBeVisible();
  await expect(palette.input).toHaveValue('');
  await expect(palette.input).toBeFocused();
});

testNoBugs('offers no target the user may not create', async ({ appPage }) => {
  const palette = new PalettePage(appPage);
  await palette.openQuickPage();
  await palette.type('Something');
  await expect(palette.row('Create Task: Something')).toBeVisible();
  await expect(palette.row('Create Bug: Something')).toHaveCount(0);
});
