/**
 * Shared helpers for talking to the dev CiviCRM instance
 * (civikitchen standalone, see docker-compose.yml).
 *
 * Used by scripts/ (extract, fixtures) AND tests/ (visual, a11y-live).
 * Everything is overridable via env for other setups.
 */

import { execSync } from 'child_process';
import type { Page } from 'playwright-core';

declare global {
  interface Window {
    angular?: {
      getTestability?: (el: Element) => { whenStable: (cb: () => void) => void };
    };
  }
}

export const BASE_URL =
  process.env.BASE_URL ?? `http://localhost:${process.env.BERLINSTREAMS_PORT ?? '8080'}`;
export const COMPOSE_PROJECT = process.env.CK_COMPOSE_PROJECT ?? 'berlinstreams';
export const ADMIN_USER = process.env.CIVI_ADMIN_USER ?? 'admin';
export const ADMIN_PASS = process.env.CIVI_ADMIN_PASS ?? 'admin';

/** Selector matching "some CiviCRM content rendered" across page types. */
export const CRM_CONTENT_SELECTOR =
  '.crm-container, #crm-container, .crm-search-results, af-form, .af-form, #bootstrap-theme';

export function execDocker(cmd: string, opts: { timeout?: number; input?: string } = {}): string {
  // JSON.stringify escapes " and \ like a double-quoted shell string, but
  // NOT $ and backticks — the shell would expand those. Reject them early
  // instead of silently mangling the command.
  if (/[$`]/.test(cmd)) {
    throw new Error(
      `execDocker: command must not contain $ or backticks (pass data via opts.input): ${cmd}`,
    );
  }
  return execSync(
    `docker compose -p ${COMPOSE_PROJECT} exec -T app bash -c ${JSON.stringify(cmd)}`,
    { encoding: 'utf-8', timeout: opts.timeout ?? 60000, input: opts.input },
  );
}

/** Run a cv command in the site root (cv runs as www-data inside the image). */
export function cv(cmd: string, opts: { timeout?: number; input?: string } = {}): string {
  return execDocker(`cd /var/www/html && cv ${cmd}`, opts);
}

export function assertInstanceUp(): void {
  try {
    execDocker('echo ok', { timeout: 5000 });
  } catch {
    throw new Error(
      `CiviCRM Docker instance not running — start with: docker compose -p ${COMPOSE_PROJECT} up -d`,
    );
  }
}

export function setTheme(streamName: string): void {
  cv(
    `ev 'Civi::settings()->set("theme_backend", "${streamName}"); Civi::settings()->set("theme_frontend", "${streamName}");'`,
  );
}

/** mode: 'light' | 'dark' | 'inherit' */
export function setDarkMode(mode: string): void {
  cv(
    `ev 'Civi::settings()->set("riverlea_dark_mode_backend", "${mode}"); Civi::settings()->set("riverlea_dark_mode_frontend", "${mode}");'`,
  );
}

export function flush(): void {
  cv('flush');
}

/** Log in via the Standalone login form (selector-tolerant; the form is JS-rendered). */
export async function login(page: Page): Promise<void> {
  await page.goto(`${BASE_URL}/civicrm/login`);
  await page.waitForSelector('form input[type="password"]', { timeout: 15000 });
  await page.locator('form input[type="text"], form input[type="email"]').first().fill(ADMIN_USER);
  await page.locator('form input[type="password"]').first().fill(ADMIN_PASS);
  await page.locator('form button[type="submit"], form input[type="submit"]').first().click();
  await page.waitForLoadState('networkidle');
}

/** Where global-setup stores the authenticated session for reuse. */
export const STORAGE_STATE = 'tests/.auth/admin.json';

/**
 * Navigate to a page as an authenticated user. Contexts normally start
 * authenticated via storageState (see tests/global-setup.ts); if the
 * session expired we land on the login form, log in and retry once.
 */
export async function gotoAuthed(page: Page, path: string): Promise<void> {
  await page.goto(`${BASE_URL}${path}`);
  await page.waitForLoadState('networkidle');
  const onLoginForm = await page
    .locator('form input[type="password"]')
    .isVisible()
    .catch(() => false);
  if (onLoginForm) {
    await login(page);
    await page.goto(`${BASE_URL}${path}`);
    await page.waitForLoadState('networkidle');
  }
}

/**
 * Wait until the page is genuinely settled — no fixed sleeps:
 *  1. a CiviCRM content container appeared,
 *  2. AngularJS reports stability (empty $http/$timeout queues; the same
 *     signal Protractor used) — no-op on non-Angular pages,
 *  3. web fonts finished loading (screenshot stability with woff2 faces),
 *  4. two animation frames flushed (layout painted).
 */
export async function waitForCiviCRM(page: Page): Promise<void> {
  try {
    await page.waitForSelector(CRM_CONTENT_SELECTOR, { timeout: 15000 });
  } catch {
    // Some pages may not have a standard container
  }
  await page
    .evaluate(
      () =>
        new Promise<void>((resolve) => {
          const done = () => {
            resolve();
          };
          setTimeout(done, 5000); // safety cap: never hang on $interval pollers
          const root = document.querySelector('.ng-scope') ?? document.body;
          try {
            if (window.angular?.getTestability) {
              window.angular.getTestability(root).whenStable(done);
              return;
            }
          } catch {
            // element not in an Angular app — nothing to wait for
          }
          done();
        }),
    )
    .catch(() => {});
  await page
    .evaluate(() => (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready)
    .catch(() => {});
  await page
    .evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              resolve();
            });
          });
        }),
    )
    .catch(() => {});
}
