import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect, SEED } from './fixtures';
import { EntityPage } from '../pages';

// TKT-1NC0F7: a relation field with `direction: incoming` shows the entities
// whose edges end at the entry, here the owner of a task. The right to change
// it comes from the relation grant, and not from the right to update a task.

const PERSON_TYPE = `  person:
    label: Person
    id_type: sequential
    id_prefix: PERS
    properties:
      title:
        type: string
        required: true

`;

const OWNS_RELATION = `  owns:
    from: [person]
    to: [task]
    max_incoming: 1
    inverse: { id: has_owner, label: Owner }
`;

const SECTION = `      - heading: "People"
        source: entry
        display: properties
        render: input
        hide_empty_fields: true
        fields:
          - relation: owns
            direction: incoming
      - heading: "Classification"`;

const ACL = (permissions: string) => `relation_grants:
  owns:
    permission: assign
roles:
  worker:
    read: ["*"]
    update: [task]
    permissions: [${permissions}]
assignments:
  e2e@example.com: worker
`;

function edit(file: string, from: string, to: string) {
  const text = fs.readFileSync(file, 'utf8');
  if (!text.includes(from)) throw new Error(`${file} has no ${from}`);
  fs.writeFileSync(file, text.replace(from, () => to));
}

function withPermissions(permissions: string) {
  return base.extend({
    testProject: async ({ testProject }, use) => {
      const schema = path.join(testProject, 'schema.yaml');
      edit(schema, '\nentities:\n', `\nentities:\n${PERSON_TYPE}`);
      edit(schema, '\nrelations:\n', `\nrelations:\n${OWNS_RELATION}`);
      edit(path.join(testProject, 'app.yaml'), '      - heading: "Classification"', SECTION);
      fs.mkdirSync(path.join(testProject, 'entities', 'persons'), { recursive: true });
      for (const [id, title] of [['PERS-001', 'Anna'], ['PERS-002', 'Bram']]) {
        fs.writeFileSync(
          path.join(testProject, 'entities', 'persons', `${id}.md`),
          `---\nid: ${id}\ntype: person\ntitle: ${title}\n---\n`,
        );
      }
      fs.writeFileSync(
        path.join(testProject, 'relations', `PERS-001--owns--${SEED.tasks.writeUnitTests}.md`),
        `---\nfrom: PERS-001\nrelation: owns\nto: ${SEED.tasks.writeUnitTests}\n---\n`,
      );
      fs.writeFileSync(path.join(testProject, 'acl.yaml'), ACL(permissions));
      await use(testProject);
    },
  });
}

const KEY = 'relation:owns:incoming';

withPermissions('assign')('a user with the right replaces, removes and adds the owner', async ({ appPage }) => {
  const entity = new EntityPage(appPage);
  await entity.navigateToEntity('task', SEED.tasks.writeUnitTests);
  await entity.expectRelationFieldLinks('People', KEY, ['Anna']);
  await entity.expectRelationFieldButton('People', KEY, 'Change Owner: Anna');

  await entity.openRelationFieldMenu('People', KEY, ['Bram', 'Remove Anna']);
  expect(await entity.chooseRelationFieldRow('Bram')).toMatchObject({
    relations: {
      has_owner: { remove: [{ id: 'PERS-001' }], add: [{ type: 'person', id: 'PERS-002' }] },
    },
  });
  await entity.expectRelationFieldLinks('People', KEY, ['Bram']);

  await entity.openRelationFieldMenu('People', KEY, ['Anna', 'Remove Bram']);
  await entity.chooseRelationFieldRow('Remove Bram');
  await entity.expectRelationFieldButton('People', KEY, 'Change Owner: none');

  await entity.openRelationFieldMenu('People', KEY, ['Anna', 'Bram']);
  await entity.chooseRelationFieldRow('Anna');
  await entity.navigateToEntity('task', SEED.tasks.writeUnitTests);
  await entity.expectRelationFieldLinks('People', KEY, ['Anna']);
});

// TASK-002 has no owner, and the section has only this field.
withPermissions('assign')('an empty field stays for a user who can fill it', async ({ appPage }) => {
  const entity = new EntityPage(appPage);
  await entity.navigateToEntity('task', 'TASK-002');
  await entity.expectRelationFieldButton('People', KEY, 'Change Owner: none');
  await entity.expectNoEmptyFieldsToggle('People');
  await entity.expectNoValuesLine('People', false);
  await entity.openRelationFieldMenu('People', KEY, ['Anna', 'Bram']);
  await entity.chooseRelationFieldRow('Anna');
  await entity.expectRelationFieldLinks('People', KEY, ['Anna']);
});

withPermissions('')('an empty field hides for a user who cannot fill it', async ({ appPage }) => {
  const entity = new EntityPage(appPage);
  await entity.navigateToEntity('task', 'TASK-002');
  await entity.expectSectionLacksProperty('People', KEY);
  await entity.expectNoValuesLine('People', true);
});

withPermissions('')('a user without the right sees the owner and cannot change it', async ({ appPage }) => {
  const entity = new EntityPage(appPage);
  await entity.navigateToEntity('task', SEED.tasks.writeUnitTests);
  await entity.expectRelationFieldLinks('People', KEY, ['Anna']);
  await entity.expectRelationFieldHref('People', KEY, /\/entity\/person\/PERS-001$/);
  await entity.expectRelationFieldReadOnly('People', KEY);
});
