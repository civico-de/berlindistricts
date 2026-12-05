import { expect, test } from '@playwright/test';
import { MEMBERSHIP_TYPES } from '../scripts/lib/catalog';
import {
  BASE_URL,
  flush,
  gotoAuthed,
  login,
  resolveFixturePath,
  setTheme,
} from '../scripts/lib/civi';

test('desktop sidebar and mobile drawer', async ({ page }) => {
  await gotoAuthed(page, '/civicrm/admin?reset=1');
  const menu = page.locator('#civicrm-menu');
  await expect(menu).toHaveCSS('flex-direction', 'column');
  await expect(menu).toHaveClass(/\bsm-vertical\b/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('label[for="crm-menubar-state"]').click();
  await expect(page.locator('#crm-menubar-state')).toBeChecked();
  await expect(menu).toBeVisible();
});

test.describe('mobile reports', () => {
  test.use({ isMobile: true, hasTouch: true });

  test('report list fits the viewport and keeps the mobile menu reachable', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoAuthed(page, '/civicrm/report/list?compid=1&reset=1');
    const row = page.locator('.crm-report-instanceList:visible').first();
    await expect(row).toBeVisible();
    const menuButton = page.locator('label[for="crm-menubar-state"]');
    for (const width of [320, 390, 767]) {
      await page.setViewportSize({ width, height: 844 });
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBe(width);
      await expect(menuButton).toBeInViewport({ ratio: 1 });
      await expect(row.locator('a.action-item').first()).toBeInViewport({ ratio: 1 });
      await row.locator('.btn-slide').tap();
      await expect(row.locator('.panel')).toBeInViewport({ ratio: 1 });
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBe(width);
      await menuButton.tap();
      await expect(page.locator('#crm-menubar-state')).toBeChecked();
      await menuButton.tap();
    }
  });
});

test('home opens the dashboard and menu search is keyboard accessible under Search', async ({
  page,
}) => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 850 });
    await gotoAuthed(page, '/civicrm/berlindistricts-searchkit');
    if (width < 768) {
      await page.locator('label[for="crm-menubar-state"]').click();
    }
    const menu = page.locator('#civicrm-menu');
    const contacts = menu.getByRole('textbox', { name: 'Search contacts' });
    await expect(contacts).toBeVisible();
    await expect(contacts).toHaveAttribute('id', 'crm-qsearch-input');
    const search = menu.locator(':scope > [data-name="Search"]');
    await search.locator(':scope > a').press('Enter');
    const finder = search.getByRole('textbox', { name: 'Find menu item...' });
    await page.keyboard.press('Tab');
    await expect(finder).toBeFocused();
    await finder.pressSequentially('SearchKit');
    const result = search.locator('[data-name="MenubarDrillDown"] ul a').first();
    await expect(result).toBeVisible();
    await finder.press('Tab');
    await expect(result).toBeFocused();
    await result.press('Enter');
    await expect(page).toHaveURL(/civicrm\/admin\/search/);
    if (width < 768) {
      await page.locator('label[for="crm-menubar-state"]').click();
    }
    const home = menu.locator(':scope > [data-name="Home"] > a');
    await expect(home).not.toHaveAttribute('aria-haspopup', 'true');
    await home.press('Enter');
    await expect(page.locator('#civicrm-dashboard berlin-activity-feed')).toBeVisible();
  }
});

test('collapsed Search offers the native contact quicksearch and menu finder', async ({ page }) => {
  await gotoAuthed(page, MEMBERSHIP_TYPES.path);
  const menu = page.locator('#civicrm-menu');
  const search = menu.locator(':scope > [data-name="Search"]');
  const trigger = search.locator(':scope > a');
  const contact = menu.getByRole('textbox', { name: 'Search contacts' });
  const toggle = page.locator('#berlinnav-toggle a');
  await toggle.click();
  await page.reload();
  await trigger.press('Enter');
  await page.keyboard.press('Tab');
  await expect(contact).toBeFocused();
  await expect(search.getByRole('textbox', { name: 'Find menu item...' })).toBeVisible();

  await page.route('**/civicrm/ajax/api4/Contact/autocomplete*', (route) =>
    route.fulfill({
      json: { values: [{ id: 987654, label: 'Navigation fixture', description: [] }], count: 1 },
    }),
  );
  await contact.pressSequentially('fixture');
  const suggestion = page
    .locator('.crm-quickSearch-results')
    .getByRole('link', { name: 'Navigation fixture' });
  await expect(suggestion).toBeVisible();
  await expect(suggestion).toHaveAttribute('href', /contact\/view.*cid=987654/);
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(contact).toBeFocused();
  await contact.press('Escape');
  await expect(suggestion).toBeHidden();

  await toggle.click();
  await expect(menu.locator(':scope > #crm-qsearch input#crm-qsearch-input')).toHaveValue(
    'fixture',
  );
  await toggle.click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('label[for="crm-menubar-state"]').click();
  await expect(menu.locator(':scope > #crm-qsearch input#crm-qsearch-input')).toBeVisible();
  await expect(menu.locator('#crm-qsearch-input')).toHaveCount(1);
});

test('public event shows the sidebar only for visitors with a core menu', async ({
  page,
  browser,
}) => {
  const path = resolveFixturePath('/civicrm/event/info?reset=1&id={demoEvent}');
  if (!path) throw new Error('Public event fixture missing. Run bun run fixtures.');
  await gotoAuthed(page, path);
  await expect(page.locator('.crm-event-info-form-block')).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/\bcrm-standalone-frontend\b/);
  await expect(page.locator('#berlinnav-dark')).toHaveCount(0);
  const menu = page.locator('#civicrm-menu');
  await expect(menu).toHaveCSS('flex-direction', 'column');
  await expect(menu).toHaveClass(/\bsm-vertical\b/);
  const account = menu.locator('[data-name="berlinnavAccount"] > a');
  await account.click();
  await expect(menu.locator('[data-name="My Account"] > a')).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('label[for="crm-menubar-state"]').click();
  await expect(menu).toBeVisible();
  await expect(menu).not.toHaveClass(/\bsm-vertical\b/);

  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    const event = await guest.newPage();
    await event.goto(BASE_URL + path);
    await expect(event.locator('.crm-event-info-form-block')).toBeVisible();
    await expect(event.locator('#civicrm-menu')).toHaveCount(0);
    await expect(event.locator('html')).not.toHaveClass(/\bberlinnav-vertical\b/);
    await expect(event.locator('script[src*="js/navigation.js"]')).toHaveCount(0);
  } finally {
    await guest.close();
  }
});

test('short desktop can reach sidebar controls with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 350 });
  await gotoAuthed(page, MEMBERSHIP_TYPES.path);
  const toggle = page.locator('#berlinnav-toggle a');
  await expect(page.locator('#civicrm-menu-nav')).toHaveClass(/\bberlinnav-tall\b/);
  await toggle.focus();
  await expect(toggle).toBeInViewport({ ratio: 1 });
  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
});

test('mobile drawer offers the color switch on first load', async ({ page, browser }) => {
  setTheme('mitte');
  flush();
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoAuthed(page, MEMBERSHIP_TYPES.path);
  await page.locator('label[for="crm-menubar-state"]').click();
  const trigger = page.locator('#civicrm-menu > [data-name="berlinnavAccount"] > a');
  await trigger.click();
  const color = page.getByRole('combobox', { name: 'Color mode' });
  await expect(color).toBeVisible();
  const dark = page.locator('#berlinnav-dark');
  const previous = await color.inputValue();
  const mode = previous === 'dark' ? 'light' : 'dark';
  try {
    await color.selectOption(mode);
    await expect(dark).toHaveAttribute('media', mode === 'dark' ? 'all' : 'not all');
    await page.reload();
    await expect(dark).toHaveAttribute('data-color-mode', mode);
    await page.locator('label[for="crm-menubar-state"]').click();
    await trigger.click();
    await expect(color).toHaveValue(mode);
    const fresh = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    try {
      const otherDevice = await fresh.newPage();
      await login(otherDevice);
      await gotoAuthed(otherDevice, MEMBERSHIP_TYPES.path);
      await expect(otherDevice.locator('#berlinnav-dark')).toHaveAttribute('data-color-mode', mode);
      await expect(otherDevice.locator('#berlinnav-dark')).toHaveAttribute(
        'media',
        mode === 'dark' ? 'all' : 'not all',
      );
    } finally {
      await fresh.close();
    }
  } finally {
    await color.selectOption(previous);
    await expect(dark).toHaveAttribute('data-color-mode', previous);
  }
});

test('sidebar follows the visible order after desktop and mobile resizing', async ({ page }) => {
  await gotoAuthed(page, MEMBERSHIP_TYPES.path);
  const home = page.locator('#civicrm-menu > li[data-name="Home"]');
  const search = page.locator('#civicrm-menu > li[data-name="Search"]');
  await expect(home).toBeVisible();
  await expect(page.locator('#access')).toBeVisible();
  const homeLink = home.locator(':scope > a');
  await homeLink.focus();
  await page.keyboard.press('Tab');
  await expect(search.locator(':scope > a')).toBeFocused();
  for (const width of [1024, 390, 1000]) {
    await page.setViewportSize({ width, height: 768 });
    if (width < 768) {
      await page.locator('label[for="crm-menubar-state"]').click();
    }
    await expect(home).toBeVisible();
    const homeBox = await home.boundingBox();
    const searchBox = await search.boundingBox();
    expect(homeBox!.y + homeBox!.height).toBeLessThanOrEqual(searchBox!.y + 1);
  }
});

test('sidebar controls remain usable if browser storage is blocked after loading', async ({
  page,
}) => {
  setTheme('mitte');
  flush();
  await gotoAuthed(page, MEMBERSHIP_TYPES.path);
  const account = page.locator('#civicrm-menu > [data-name="berlinnavAccount"]');
  await account.locator(':scope > a').click();
  const color = page.getByRole('combobox', { name: 'Color mode' });
  await account.locator('[data-name="My Account"] > a').focus();
  await page.keyboard.press('Tab');
  await expect(color).toBeFocused();
  await page.evaluate(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage blocked', 'SecurityError');
      },
    });
  });
  const dark = page.locator('#berlinnav-dark');
  const previous = await color.inputValue();
  try {
    await color.selectOption('auto');
    await expect(dark).toHaveAttribute('media', '(prefers-color-scheme: dark)');
    await color.press('l');
    await expect(color).toHaveValue('light');
    await expect(dark).toHaveAttribute('media', 'not all');
    await color.selectOption('dark');
    await expect(dark).toHaveAttribute('media', 'all');
    await color.selectOption('auto');
    await expect(dark).toHaveAttribute('media', '(prefers-color-scheme: dark)');
  } finally {
    await color.selectOption(previous);
    await expect(dark).toHaveAttribute('data-color-mode', previous);
  }
  await color.press('Tab');
  await expect(account.locator('[data-name="Log out"] > a')).toBeFocused();
  const toggle = page.locator('#berlinnav-toggle a');
  await toggle.click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('html')).not.toHaveClass(/\bberlinnav-vertical\b/);
  await page.setViewportSize({ width: 1000, height: 768 });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('desktop keeps the footer when Core supplies no status shortcut', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoAuthed(page, MEMBERSHIP_TYPES.path);
  const footer = page.locator('#civicrm-footer');
  await footer.locator('.status').evaluate((status) => {
    status.remove();
  });
  await page.setViewportSize({ width: 1000, height: 768 });
  await expect(page.locator('#berlinnav-toggle')).toBeVisible();
  await expect(page.locator('#berlinnav-status')).toHaveCount(0);
  await expect(footer).toBeVisible();
});

test('personal account actions are reachable from the expanded sidebar, icon rail and mobile drawer', async ({
  page,
}) => {
  await gotoAuthed(page, MEMBERSHIP_TYPES.path);
  const menu = page.locator('#civicrm-menu');
  const account = menu.locator(':scope > [data-name="berlinnavAccount"]');
  const trigger = account.locator(':scope > a');
  const profile = account.locator('[data-name="My Account"] > a');
  const logout = account.locator('[data-name="Log out"] > a');
  await expect(account.locator(':scope > a > i.fa-user-circle')).toBeVisible();
  await expect(trigger).toHaveAccessibleName('Account');
  await expect(menu.locator('[data-name="My Account"]')).toHaveCount(1);
  await expect(menu.locator('[data-name="Log out"]')).toHaveCount(1);
  await trigger.focus();
  await trigger.press('Enter');
  await expect(profile).toBeVisible();
  await expect(logout).toHaveAttribute('href', /\/civicrm\/logout(?:\?|$)/);
  await trigger.press('Escape');
  await expect(profile).toBeHidden();

  await page.locator('#berlinnav-toggle a').click();
  await expect(trigger).toHaveAccessibleName('Account');
  await trigger.click();
  await expect(profile).toBeVisible();
  await profile.click();
  await expect(page).toHaveURL(/\/civicrm\/my-account(?:\?|#|$)/);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('label[for="crm-menubar-state"]').click();
  await trigger.click();
  await expect(profile).toBeVisible();
  await expect(logout).toBeVisible();
});
