import { type Locator, type Page, expect } from '@playwright/test';
import { BasePage } from './base.page';

/** The command palette, and the `/quick` page that shows the same panel. */
export class PalettePage extends BasePage {
  readonly input: Locator;
  readonly dialog: Locator;
  readonly formDialog: Locator;
  readonly discardPrompt: Locator;

  constructor(page: Page) {
    super(page);
    this.input = page.locator('.cmdk-input');
    this.dialog = page.getByRole('dialog', { name: 'Quick jump' });
    this.formDialog = page.locator('.inline-create-panel');
    this.discardPrompt = page.getByRole('alertdialog');
  }

  async openSearch() {
    await this.page.keyboard.press('ControlOrMeta+k');
    await expect(this.input).toBeFocused();
  }

  /** `q`, which starts in create mode. It works once the config is loaded. */
  async openCreate() {
    await expect(this.page.getByRole('link', { name: 'Dashboard' }).first()).toBeVisible();
    await this.page.keyboard.press('q');
    await expect(this.input).toBeFocused();
  }

  async openQuickPage(query = '') {
    await this.page.goto(new URL(`/quick${query}`, this.page.url()).href);
  }

  row(name: string): Locator {
    return this.page.getByRole('option', { name });
  }

  group(name: string): Locator {
    return this.page.getByRole('group', { name, exact: true });
  }

  async type(text: string) {
    await this.input.fill(text);
  }

  async press(key: string) {
    await this.input.press(key);
  }

  toast(text: string): Locator {
    return this.toastContainer.filter({ hasText: text });
  }

  /** A property's field in the create form. */
  formField(property: string): Locator {
    return this.formDialog.locator(`#field-${property}`);
  }
}
