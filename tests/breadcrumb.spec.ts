import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { addFixtureStyles } from '../scripts/lib/fixture-styles';
import { VARIANTS } from '../scripts/lib/stream-definitions';

for (const stream of Object.keys(VARIANTS)) {
  test(`breadcrumb wraps and keeps a visible focus ring in ${stream}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const pageTitle = 'Veranstaltungsanmeldungsbenachrichtigungseinstellungen';
    await page.route('http://breadcrumb.test/**', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<!DOCTYPE html><html lang="de"><head><title>Einstellungen</title></head>
        <body><div id="crm-container" class="crm-container">
        <nav class="breadcrumb" aria-label="Brotkrumen"><ol>
          <li><a href="/civicrm">CiviCRM</a></li>
          <li><a href="/civicrm/view?id=2">Verwaltung</a></li>
          <li><a href="/civicrm/view?id=1#">Einstellungen</a></li>
        </ol></nav>
        <div class="crm-page-title-wrapper"><h1>Einstellungen</h1></div>
        </div></body></html>`,
      }),
    );
    await page.goto('http://breadcrumb.test/civicrm/view?reset=1&id=1');
    await addFixtureStyles(page, stream, 'light', process.env.CIVICRM_BASE_URL);
    await page.addStyleTag({ content: 'body { background:var(--crm-page-bg-color) }' });
    await page.addScriptTag({ path: 'js/breadcrumb.js' });
    const nav = page.getByRole('navigation');
    const current = nav.locator('[aria-current="page"]');
    await expect(current).toHaveText('Einstellungen');
    await expect(nav.getByRole('link')).toHaveCount(2);
    await expect(nav.getByRole('link', { name: 'Verwaltung' })).toHaveAttribute(
      'href',
      '/civicrm/view?id=2',
    );

    await page.locator('h1').evaluate((heading, title) => {
      heading.textContent = title;
    }, pageTitle);
    await expect(current).toHaveText(pageTitle);
    await expect(current).toBeInViewport({ ratio: 1 });
    await expect.poll(() => nav.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.keyboard.press('Tab');
    const first = nav.getByRole('link').first();
    await expect(first).toBeFocused();
    for (const mode of ['light', 'dark']) {
      if (mode === 'dark') {
        await addFixtureStyles(page, stream, 'dark', process.env.CIVICRM_BASE_URL);
      }
      await expect(first).toHaveCSS('outline-style', 'solid');
      const results = await new AxeBuilder({ page })
        .include('nav')
        .withRules(['color-contrast'])
        .analyze();
      expect(results.violations, mode).toHaveLength(0);
    }
  });
}

test('standalone ancestors keep their links when the current page is absent', async ({ page }) => {
  await page.route('http://breadcrumb.test/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<div id="crm-container"><nav class="breadcrumb"><ol><li><a href="/civicrm">Home</a></li>
      <li><a href="/civicrm/admin">Verwaltung</a></li></ol></nav>
      <div class="crm-page-title-wrapper"><h1>Anzeigeeinstellungen</h1></div></div>`,
    }),
  );
  await page.goto('http://breadcrumb.test/civicrm/admin/setting');
  await page.addScriptTag({ path: 'js/breadcrumb.js' });
  await page.addScriptTag({ path: 'js/breadcrumb.js' });
  const nav = page.getByRole('navigation');
  await expect(nav.getByRole('link')).toHaveCount(2);
  await expect(nav.locator('li:last-child [aria-current]')).toHaveText('Anzeigeeinstellungen');
  await expect(nav.getByRole('listitem')).toHaveCount(3);
});
