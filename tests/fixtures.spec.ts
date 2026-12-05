import { expect, test } from '@playwright/test';
import { BASE_URL, gotoAuthed, resolveFixturePath } from '../scripts/lib/civi';

test('demo dashboard shows assigned work and completed correspondence', async ({ page }) => {
  await gotoAuthed(page, '/civicrm/dashboard?reset=1');
  await expect(page.locator('#civicrm-dashboard > details > summary')).toHaveAttribute(
    'aria-disabled',
    'false',
  );
  const dashlet = page.locator('.crm-activity-selector-dashlet');
  const rows = dashlet.locator('tbody');
  await expect(
    rows.getByText('Confirm the room and equipment for community night', { exact: true }),
  ).toBeVisible();
  await expect(
    rows.getByText('Discuss the neighborhood walk program', { exact: true }),
  ).toBeVisible();
  const status = dashlet.locator('select#status_id');
  // Select2 exposes the underlying multi-select to CiviCRM's change handler.
  await status.selectOption({ label: 'Completed' }, { force: true });
  await expect(rows.getByText('Sent the neighborhood invitation', { exact: true })).toBeVisible();
});

test('dashboard feed uses the full width of its widget on a wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await gotoAuthed(page, '/civicrm/dashboard?reset=1');
  const feed = page.locator('#civicrm-dashboard berlin-activity-feed');
  await expect(feed.locator('.berlin-feed-card').first()).toBeVisible();
  const container = await feed.boundingBox();
  const content = await feed.locator('.berlin-feed').boundingBox();
  expect(content!.width).toBeCloseTo(container!.width, 0);
});

test('feed filters and entries fit the available width on both feed pages', async ({ page }) => {
  for (const path of ['/civicrm/dashboard?reset=1', '/civicrm/berlindistricts-feed']) {
    const feed = page.locator('.berlin-feed');
    const filters = feed.getByRole('group', { name: 'Filter activities' });
    await page.setViewportSize({ width: 320, height: 800 });
    await gotoAuthed(page, path);
    if (path.startsWith('/civicrm/dashboard')) {
      // Core replaces cached dashlets when it receives the user's saved layout.
      await expect(page.locator('#civicrm-dashboard > details > summary')).toHaveAttribute(
        'aria-disabled',
        'false',
      );
    }
    for (const width of [320, 1024, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(feed.locator('.berlin-feed-card').first()).toBeVisible();
      const fits = await feed.evaluate((el) => {
        const containers = [
          el,
          ...el.querySelectorAll('.berlin-feed-filters, .berlin-feed-list, .berlin-feed-card'),
        ];
        return containers.every(
          (node) => node.clientWidth > 0 && node.scrollWidth <= node.clientWidth,
        );
      });
      expect(fits).toBe(true);
    }
    // A user can place the dashlet in a narrow column even on a wide screen.
    const host = page.locator('berlin-activity-feed');
    await host.evaluate((el) => {
      el.style.maxInlineSize = '18rem';
    });
    const picker = filters.getByRole('combobox', { name: 'Filter' });
    await expect(picker).toBeVisible();
    await expect(filters.getByRole('button')).toHaveCount(0);
    await picker.focus();
    await picker.press('c');
    await expect(picker.locator('option:checked')).toHaveText('Communication');
    const call = feed
      .locator('.berlin-feed-card')
      .filter({ hasText: 'Confirmed the meeting point for the neighborhood walk' });
    await expect(call).toBeVisible();
    expect(await filters.evaluate((el) => el.scrollLeft)).toBe(0);
    await host.evaluate((el) => {
      el.style.maxInlineSize = '';
    });
    await expect(filters.getByRole('button', { name: 'Communication' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await filters.getByRole('button', { name: 'All', exact: true }).click();
    await host.evaluate((el) => {
      el.style.maxInlineSize = '18rem';
    });
    await expect(picker.locator('option:checked')).toHaveText('All');
  }
});

test('dashboard remembers independent dashlet heights after reload', async ({ page }) => {
  await gotoAuthed(page, '/civicrm/dashboard?reset=1');
  const feed = page.locator('crm-dashlet:has(berlin-activity-feed)');
  const tasks = page.locator('crm-dashlet:has(.crm-activity-selector-dashlet)');
  const height = (widget: typeof feed) => widget.locator('berlin-dashlet-height select');
  const content = (widget: typeof feed) => widget.locator(':scope > .crm-dashlet-content');

  const toggle = page.locator('#civicrm-dashboard > details > summary');
  const title = feed.locator('.berlin-dashlet-title');
  const toolbar = feed.locator('.crm-dashlet-header');
  const filter = page.getByRole('searchbox', { name: 'Filter available dashlets' });

  await expect(page.locator('#civicrm-dashboard > :last-child > summary')).toHaveText(
    'Edit dashboard',
  );
  const help = page.locator('#access');
  await expect(help).toHaveCSS('clip-path', 'inset(50%)');
  await help.getByRole('link').focus();
  await expect(help).toHaveCSS('clip-path', 'none');
  await toggle.focus();
  await expect(help).toHaveCSS('clip-path', 'inset(50%)');
  await expect(toggle).toHaveAttribute('aria-disabled', 'false');
  await expect(title).toBeVisible();
  await expect(toolbar).toBeHidden();
  await expect(height(feed)).toBeHidden();
  await toggle.press('Enter');
  await expect(toggle).toHaveText('Finish editing');
  await expect(title).toBeHidden();
  await expect(toolbar).toBeVisible();
  await filter.fill('Berlin');
  await expect(filter).toBeVisible();
  await height(feed).selectOption('700');
  await height(tasks).selectOption('300');
  await toggle.click();
  await expect(title).toBeVisible();
  await expect(filter).toBeHidden();
  await expect(content(feed)).toHaveCSS('height', '700px');
  await page.reload();
  await expect(toolbar).toBeHidden();
  await expect(content(feed)).toHaveCSS('height', '700px');
  await expect(content(tasks)).toHaveCSS('height', '300px');
  await expect(toggle).toHaveAttribute('aria-disabled', 'false');
  await toggle.click();
  await expect(height(feed)).toHaveValue('700');
  await height(feed).selectOption('500');
  await toggle.click();
  await expect(content(feed)).toHaveCSS('height', '500px');
  await expect(feed.locator('.berlin-feed-card').first()).toBeVisible();
  expect(await content(feed).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await toggle.click();
  await height(feed).selectOption('auto');
  await expect(feed).not.toHaveClass(/berlin-dashlet-sized/);
  await toolbar.locator('.crm-dashlet-collapse').click();
  await toggle.click();
  await expect(content(feed)).toBeHidden();
  const disclosure = title.getByRole('button');
  await expect(disclosure).toHaveAttribute('aria-expanded', 'false');
  await disclosure.press('Enter');
  await expect(disclosure).toHaveAttribute('aria-expanded', 'true');
  await expect(disclosure).toBeFocused();
  await expect(content(feed)).toBeVisible();
  await expect(content(tasks)).toHaveCSS('height', '300px');
});

test('feed links people and filters real CRM events on the dashboard and feed page', async ({
  page,
}) => {
  for (const path of ['/civicrm/dashboard?reset=1', '/civicrm/berlindistricts-feed']) {
    await gotoAuthed(page, path);
    const feed = page.locator('.berlin-feed');
    await expect(feed.getByRole('button', { name: 'All', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const gift = feed.locator('.berlin-feed-card').filter({ hasText: 'donated 70 euros.' });
    await expect(gift.locator('.berlin-feed-sentence a')).toHaveAttribute(
      'href',
      /contact\/view.*cid=\d+/,
    );
    const dates = await feed.locator('time').evaluateAll((nodes) =>
      nodes.map((n) => {
        if (!(n instanceof HTMLTimeElement) || !n.dateTime)
          throw new Error('Missing activity date');
        const iso = n.dateTime.length === 10 ? n.dateTime + 'T00:00:00' : n.dateTime;
        const timestamp = Date.parse(iso + 'Z');
        if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString() !== iso + '.000Z') {
          throw new Error('Invalid activity date');
        }
        return timestamp;
      }),
    );
    expect(dates).toEqual([...dates].sort((a, b) => b - a));
    await feed.getByRole('button', { name: 'Donations and payments' }).click();
    await expect(gift).toBeVisible();
    await expect(feed.getByRole('button', { name: 'Load more' })).toBeVisible();
    const count = await feed.locator('.berlin-feed-card').count();
    await feed.getByRole('button', { name: 'Load more' }).click();
    await expect.poll(() => feed.locator('.berlin-feed-card').count()).toBeGreaterThan(count);
    const ids = await feed
      .locator('.berlin-feed-meta a')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    expect(new Set(ids).size).toBe(ids.length);
    await feed.getByRole('button', { name: 'Events' }).click();
    const registration = feed
      .locator('.berlin-feed-card')
      .filter({ hasText: 'registered for “Berlin Districts Demo Event”.' });
    await expect(registration.locator('.berlin-feed-sentence a')).toBeVisible();
    await expect(gift).toHaveCount(0);
    await feed.getByRole('button', { name: 'Memberships' }).click();
    await expect(
      feed.locator('.berlin-feed-card').filter({ hasText: 'Membership signup' }).first(),
    ).toBeVisible();
    await feed.getByRole('button', { name: 'Changes' }).click();
    const edit = feed
      .locator('.berlin-feed-sentence')
      .filter({ hasText: 'edited contact' })
      .first();
    await expect(edit.locator('a')).toHaveCount(2);
    await feed.getByRole('button', { name: 'Communication' }).click();
    const call = feed
      .locator('.berlin-feed-card')
      .filter({ hasText: 'Confirmed the meeting point for the neighborhood walk' });
    await expect(call).toBeVisible();
    await expect(
      feed
        .locator('.berlin-feed-card')
        .filter({ hasText: 'Confirm the room and equipment for community night' }),
    ).toBeVisible();
    await call.getByRole('link', { name: 'View activity' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
  }
});

test('demo contact directory filters SearchKit results and opens the Afform', async ({ page }) => {
  await gotoAuthed(page, '/civicrm/berlindistricts-searchkit');
  const results = page.locator('crm-search-display-table tbody tr');
  const city = page.getByRole('textbox', { name: 'City' });
  await expect.poll(() => results.count()).toBeGreaterThan(1);
  await city.fill('Potsdam');
  await city.press('Tab');
  await expect(results).toHaveCount(1);
  await expect(results.getByText('Potsdam', { exact: true })).toBeVisible();
  await city.fill('');
  await city.press('Tab');
  await expect.poll(() => results.count()).toBeGreaterThan(1);
  const toolbar = page.locator('crm-search-display-table .form-inline').first();
  const actions = toolbar.locator('.crm-search-task-menu');
  await actions.click();
  await expect(actions).toHaveAttribute('aria-expanded', 'true');
  await actions.press('Escape');
  await expect(actions).toHaveAttribute('aria-expanded', 'false');
  await toolbar.getByRole('link', { name: 'Create a demo contact' }).click();
  await expect(page).toHaveURL(/civicrm\/berlindistricts-demo/);
  await expect(page.getByRole('button', { name: 'Create contact' })).toBeVisible();
});

test('SearchKit keeps the bulk selection controls together at narrow and wide widths', async ({
  page,
}) => {
  await gotoAuthed(page, '/civicrm/berlindistricts-searchkit');
  const header = page.locator('th.crm-search-result-select');
  const buttons = header.getByRole('button');
  const [toggle, menu] = [buttons.nth(0), buttons.nth(1)];
  const rows = page.locator('.crm-search-ctrl-select-row');
  await expect(toggle).toBeEnabled();

  for (const viewportWidth of [320, 1440]) {
    await page.setViewportSize({ width: viewportWidth, height: 900 });
    const [left, right] = await buttons.evaluateAll((elements) =>
      elements.map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return { x, y, width, height };
      }),
    );
    expect(left.y).toBe(right.y);
    expect(Math.abs(left.x + left.width - right.x)).toBeLessThanOrEqual(1);
    expect(Math.min(left.height, left.width, right.width, right.height)).toBeGreaterThanOrEqual(24);
    let resumeSelection!: () => void;
    const pendingSelection = new Promise<void>((resolve) => {
      resumeSelection = resolve;
    });
    await page.route(
      '**/civicrm/ajax/api4/SearchDisplay/run*',
      async (route) => {
        await pendingSelection;
        await route.continue();
      },
      { times: 1 },
    );
    try {
      await toggle.focus();
      await toggle.press('Space');
      await expect(toggle).toBeDisabled();
      await expect(menu).toBeDisabled();
    } finally {
      resumeSelection();
    }
    await expect(header.locator('.fa-check-square-o')).toBeVisible();
    await expect(rows.first()).toBeChecked();
    await expect(rows.first()).toBeEnabled();
    await toggle.press('Tab');
    await expect(menu).toBeFocused();
    await menu.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await header.getByRole('link', { name: 'None', exact: true }).click();
    await expect(rows.first()).not.toBeChecked();
    await rows.first().check();
    await expect(header.locator('.fa-minus-square-o')).toBeVisible();
    await toggle.click();
    await expect(header.locator('.fa-square-o')).toBeVisible();
  }
});

test('public demo event shows the neighborhood program and registration', async ({ browser }) => {
  const path = resolveFixturePath('/civicrm/event/info?reset=1&id={demoEvent}');
  if (!path) throw new Error('Public event fixture is missing');
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    const page = await context.newPage();
    await page.goto(`${BASE_URL}${path}`);
    await expect(
      page.getByText('6:30 PM · Ideas for the neighborhood walk', { exact: true }),
    ).toBeVisible();
    await expect(page.locator('a[href*="/event/register"]').first()).toBeVisible();
  } finally {
    await context.close();
  }
});
