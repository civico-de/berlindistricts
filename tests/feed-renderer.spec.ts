import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { COMPOSE_PROJECT, gotoAuthed } from '../scripts/lib/civi';

const record = {
  'id': 70001,
  'subject': 'Feed renderer fixture',
  'activity_type_id:name': 'Meeting',
  'activity_type_id:label': 'Meeting',
  'status_id:name': 'Completed',
  'status_id:label': 'Completed',
  'activity_date_time': '2026-03-01 09:00:00',
  'created_date': '2026-03-01 08:00:00',
};
const compiled = COMPOSE_PROJECT === 'berlindistricts-afreact';
const element = compiled ? 'afreact-form afreact-compiled-berlin-feed' : 'berlin-activity-feed';

test.beforeEach(async ({ page }) => {
  await page.route(/\/civicrm\/ajax\/api4\/(Activity|BerlinFeedChange)\//, async (route) => {
    const path = new URL(route.request().url()).pathname;
    const params: unknown = JSON.parse(
      new URLSearchParams(route.request().postData() ?? '').get('params') ?? '{}',
    );
    if (
      !params ||
      typeof params !== 'object' ||
      !('where' in params) ||
      !Array.isArray(params.where)
    )
      throw new Error('Expected a feed query with conditions.');
    const where: unknown[] = params.where;
    const completed = where.some(
      (condition) =>
        Array.isArray(condition) &&
        condition[0] === 'status_id:name' &&
        condition[1] === '=' &&
        condition[2] === 'Completed',
    );
    const filter = where.find(
      (condition): condition is unknown[] =>
        Array.isArray(condition) && condition[0] === 'activity_type_id:name',
    );
    const match =
      !filter ||
      (Array.isArray(filter[2]) && filter[2].includes('Meeting') === (filter[1] === 'IN'));
    const values = path.endsWith('/Activity/get') && completed && match ? [record] : [];
    await route.fulfill({ json: { values } });
  });
});

test('the feed route renders the selected implementation and filters the same activity', async ({
  page,
}) => {
  await gotoAuthed(page, '/civicrm/berlindistricts-feed');
  const feed = page.locator(element);
  await expect(feed.locator('.berlin-feed-card')).toHaveCount(1);
  await expect(feed.locator('.berlin-feed-sentence')).toContainText(record.subject);
  const buttons = feed.getByRole('group');
  await expect(buttons.getByRole('button', { name: 'Changes' })).toHaveCount(0);
  await buttons.getByRole('button', { name: 'Donations and payments' }).click();
  await expect(feed.locator('.berlin-feed-card')).toHaveCount(0);
  await expect(feed.getByText('No activities match this selection.')).toBeVisible();
  await buttons.getByRole('button', { name: 'Communication' }).click();
  await expect(feed.locator('.berlin-feed-sentence')).toContainText(record.subject);
  if (compiled) {
    await expect(page.locator('berlin-activity-feed')).toHaveCount(0);
    // Standalone can load AngularJS for page chrome. The feed must work without its Angular module.
    expect(
      await page.evaluate(() => {
        const angular = window.angular;
        if (!angular) return false;
        try {
          angular.module('berlinActivityFeed');
          return true;
        } catch (error) {
          if (error instanceof Error && error.message.includes('$injector:nomod')) return false;
          throw error;
        }
      }),
    ).toBe(false);
  }
});

test('the dashboard mounts the same feed inside its dashlet', async ({ page }) => {
  await gotoAuthed(page, '/civicrm/dashboard?reset=1');
  const dashlet = page.locator('#civicrm-dashboard').locator(element);
  await expect(dashlet.locator('.berlin-feed-sentence')).toContainText(record.subject);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the mobile feed keeps its filter accessible (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 375, height: 812 });
    await gotoAuthed(page, '/civicrm/berlindistricts-feed');
    const feed = page.locator(element);
    const picker = feed.getByRole('combobox', { name: 'Filter' });
    await expect(picker).toBeVisible();
    await expect(feed.locator('.berlin-feed-sentence')).toContainText(record.subject);
    await picker.selectOption({ label: 'Donations and payments' });
    await expect(feed.getByText('No activities match this selection.')).toBeVisible();
    await picker.selectOption({ label: 'All' });
    await expect(feed.locator('.berlin-feed-sentence')).toContainText(record.subject);
    const result = await new AxeBuilder({ page }).include(element).analyze();
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
}
