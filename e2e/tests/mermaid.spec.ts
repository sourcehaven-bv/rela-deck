import { test, expect } from './fixtures';
import { EntityPage } from '../pages';

/**
 * Exercise the real Mermaid renderer and sanitizer in Chromium. The Markdown
 * unit tests mock SVG output and cannot verify the positions of label lines.
 */
test.describe('Mermaid diagrams in entity content', () => {
  let featureId: string | null = null;

  test.beforeEach(async ({ api }) => {
    const feature = await api.createEntity('features', {
      properties: {
        title: 'Mermaid Render Feature',
        description: 'Renders a flowchart from body content',
        status: 'draft',
        priority: 'high',
      },
      content: [
        '```mermaid',
        'graph TD',
        '  A["Line1<br/>Line2"] --> B[Done]',
        '  B --> C["<img src=x onerror=alert(1)>"]',
        '```',
      ].join('\n'),
    });
    featureId = feature.id;
  });

  test.afterEach(async ({ api }) => {
    if (featureId) {
      await api.deleteEntity('features', featureId).catch(() => {});
      featureId = null;
    }
  });

  test('renders flowchart labels with their markup intact', async ({ appPage }) => {
    const entity = new EntityPage(appPage);
    await entity.navigateToEntity('feature', featureId!);
    await entity.waitForMermaidDiagram();

    const labels = (await entity.mermaidLabelTexts()).join('\n');
    expect(labels).toContain('Line1');
    expect(labels).toContain('Line2');
    expect(labels).toContain('Done');

    const lines = await entity.mermaidLabelLines('Line1');
    expect(lines.map((line) => line.text)).toEqual(['Line1', 'Line2']);
    for (const line of lines) {
      expect(line.width).toBeGreaterThan(0);
      expect(line.height).toBeGreaterThan(0);
    }
    expect(lines[1]!.top).toBeGreaterThan(lines[0]!.top);
  });

  test('strips executable content from a hostile label', async ({ appPage }) => {
    const entity = new EntityPage(appPage);
    await entity.navigateToEntity('feature', featureId!);
    await entity.waitForMermaidDiagram();

    expect(await entity.mermaidEventHandlerAttributes()).toEqual([]);
    expect(await entity.mermaidEmbeddedMediaCount()).toBe(0);
  });
});
