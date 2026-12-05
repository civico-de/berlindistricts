import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const mode of ['light', 'dark'] as const) {
  test.describe(`Handbook screenshots in ${mode} mode`, () => {
    test.use({
      colorScheme: mode,
      viewport: mode === 'dark' ? { width: 320, height: 640 } : { width: 1440, height: 900 },
    });

    test('open, navigate, zoom and return to the selected thumbnail', async ({ page }) => {
      const file = 'docs/handbook/gallery/images/mitte-sage/light/admin-membership-types.webp';
      await page.route('http://gallery.test/*.webp', (route) => route.fulfill({ path: file }));
      await page.route('http://gallery.test/', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html><html lang="en"><title>Gallery</title><article>
          <a href="first.webp"><img src="first.webp" alt="First screenshot" width="100"></a>
          <a href="second.webp"><img src="second.webp" alt="Second screenshot" width="100"></a>
          </article></html>`,
        }),
      );
      await page.goto('http://gallery.test/');
      await page.addStyleTag({ path: 'docs/handbook/viewer/screenshot.css' });
      await page.addScriptTag({ path: 'docs/handbook/viewer/screenshot.js' });
      const first = page.getByRole('link', { name: 'First screenshot' });
      await first.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      await expect(dialog).toHaveAccessibleName('First screenshot');
      await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await expect(dialog).toHaveAccessibleName('Second screenshot');
      await expect(dialog.getByRole('button', { name: 'Next screenshot' })).toBeDisabled();
      await dialog.getByRole('button', { name: 'Actual size' }).click();
      const image = dialog.getByRole('img');
      await image.evaluate((img: HTMLImageElement) => img.decode());
      expect(
        await image.evaluate((img: HTMLImageElement) => img.clientWidth === img.naturalWidth),
      ).toBe(true);
      await dialog.getByRole('button', { name: 'Fit to screen' }).click();
      const stage = dialog.getByRole('region', { name: 'Screenshot' });
      expect(
        await stage.evaluate(
          (el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight,
        ),
      ).toBe(true);
      const audit = await new AxeBuilder({ page })
        .include('dialog')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      expect(audit.violations).toHaveLength(0);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(first).toBeFocused();
    });
  });
}
