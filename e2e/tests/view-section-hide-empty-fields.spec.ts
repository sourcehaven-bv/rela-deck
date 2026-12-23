import fs from 'node:fs';
import path from 'node:path';
import { test as base, SEED } from './fixtures';
import { EntityPage, FormPage } from '../pages';

// TKT-80JY31: `hide_empty_fields` leaves out the fields without a value on the
// entity page, with a toggle to show them. The fixture's TASK-001 has a status
// and an assignee but no note. Two sections opt in: "Task" renders read-only
// (PropertyDisplay) and "Narrow fields" edits in place (SectionEditForm). The
// task edit form gets the note field too, to show the form keeps every field.
// The page has one toggle, under the last of the two sections. Its test also runs
// under a policy that lets tasks be read but not changed.

const READ_TASKS_ACL = `roles:
  reader:
    read: ["*"]
assignments:
  e2e@example.com: reader
`;

const EDITS: Array<[string, string]> = [
  [
    '      - heading: "Task"\n        source: entry\n        display: properties\n',
    '      - heading: "Task"\n        source: entry\n        display: properties\n        hide_empty_fields: true\n',
  ],
  [
    '          - property: status\n          - property: assignee\n      #',
    '          - property: status\n          - property: assignee\n          - property: note\n      #',
  ],
  [
    '      - heading: "Narrow fields"\n        source: entry\n        display: properties\n',
    '      - heading: "Narrow fields"\n        source: entry\n        display: properties\n        hide_empty_fields: true\n',
  ],
  [
    '    entity_type: task\n    title: "Task"\n    fields:\n      - property: title\n      - property: status\n      - property: assignee\n      - property: done\n',
    '    entity_type: task\n    title: "Task"\n    fields:\n      - property: title\n      - property: status\n      - property: assignee\n      - property: done\n      - property: note\n',
  ],
];

const test = base.extend({
  testProject: async ({ testProject }, use) => {
    const cfgPath = path.join(testProject, 'app.yaml');
    let cfg = fs.readFileSync(cfgPath, 'utf8');
    for (const [from, to] of EDITS) {
      if (!cfg.includes(from)) throw new Error(`fixture app.yaml changed; update this spec: ${from}`);
      cfg = cfg.replace(from, to);
    }
    fs.writeFileSync(cfgPath, cfg);
    await use(testProject);
  },
});

const readerTest = test.extend({
  testProject: async ({ testProject }, use) => {
    fs.writeFileSync(path.join(testProject, 'acl.yaml'), READ_TASKS_ACL);
    await use(testProject);
  },
});

test.describe('Hide empty fields (TKT-80JY31)', () => {
  for (const [who, run] of [['an editor', test], ['a reader', readerTest]] as const) {
    run(`${who} shows and hides empty fields, remembered across a reload`, async ({ appPage }) => {
      const entity = new EntityPage(appPage);
      await entity.navigateToEntity('task', SEED.tasks.writeUnitTests);

      await entity.expectSectionProperty('Task', 'status');
      await entity.expectSectionProperty('Task', 'assignee');
      await entity.expectSectionLacksProperty('Task', 'note');
      await entity.expectSectionLacksProperty('Narrow fields', 'note');
      await entity.expectNoEmptyFieldsToggle('Task');
      await entity.expectEmptyFieldsToggle('Narrow fields', 'Show empty fields');

      await entity.clickEmptyFieldsToggle('Narrow fields');
      await entity.expectSectionProperty('Task', 'note');
      await entity.expectSectionProperty('Narrow fields', 'note');
      await entity.expectEmptyFieldsToggle('Narrow fields', 'Hide empty fields');

      await appPage.reload();
      await entity.expectSectionProperty('Task', 'note');

      await entity.clickEmptyFieldsToggle('Narrow fields');
      await entity.expectSectionLacksProperty('Task', 'note');
    });
  }

  test('a field cleared in place stays until the user leaves the entity', async ({ appPage }) => {
    const entity = new EntityPage(appPage);
    await entity.navigateToEntity('task', SEED.tasks.writeUnitTests);
    await entity.expectSectionProperty('Narrow fields', 'assignee');

    await entity.clearSectionTextField('Narrow fields', 'assignee');
    await entity.expectSectionProperty('Narrow fields', 'assignee');

    await appPage.reload();
    await entity.expectSectionLacksProperty('Narrow fields', 'assignee');
  });

  test('the edit form still shows every field', async ({ appPage }) => {
    const entity = new EntityPage(appPage);
    await entity.navigateToEntity('task', SEED.tasks.writeUnitTests);
    await entity.expectSectionLacksProperty('Task', 'note');

    await entity.clickEdit();
    await new FormPage(appPage).expectFieldVisible('note');
  });
});
