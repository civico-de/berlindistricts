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
    CRM?: { config?: { cid?: number | string; locale?: string } };
    angular?: {
      module: (name: string) => unknown;
      getTestability?: (el: Element) => { whenStable: (cb: () => void) => void };
    };
  }
}

export const COMPOSE_PROJECT =
  process.env.CK_COMPOSE_PROJECT ?? process.env.COMPOSE_PROJECT_NAME ?? 'berlindistricts';
export const BASE_URL =
  process.env.BASE_URL ??
  process.env.CIVICRM_BASE_URL ??
  process.env.CIVIKITCHEN_SITE_URL ??
  `http://${COMPOSE_PROJECT}.localhost`;
export const ADMIN_USER = process.env.CIVI_ADMIN_USER ?? process.env.DEMO_USER ?? 'admin';
export const ADMIN_PASS = process.env.CIVI_ADMIN_PASS ?? process.env.DEMO_PASS ?? 'admin';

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

const demoTitles = {
  Event: ['Berlin Districts Demo Event', 'Berlin Streams Demo Event'],
  ContributionPage: [
    'Berlin Districts Demo Donation',
    'Berlin Districts Demo Spende',
    'Berlin Streams Demo Spende',
  ],
} as const;

function fixtureId(row: unknown): number | undefined {
  if (typeof row !== 'object' || row === null || !('id' in row)) return undefined;
  const { id } = row;
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

function demoRecordId(entity: keyof typeof demoTitles): number | undefined {
  const rows: unknown = JSON.parse(
    cv(`api4 ${entity}.get --in=json`, {
      input: JSON.stringify({
        select: ['id'],
        where: [['title', 'IN', demoTitles[entity]]],
        limit: 2,
      }),
    }),
  );
  if (!Array.isArray(rows) || rows.length > 1)
    throw new Error(`Expected at most one ${entity} fixture.`);
  if (!rows.length) return undefined;
  const id = fixtureId(rows[0]);
  if (id === undefined) throw new Error(`Invalid ${entity} fixture ID.`);
  return id;
}

let demoCid: number | undefined;
function demoContactId(): string {
  if (demoCid === undefined) {
    // This external identifier is shared with installations upgraded from Berlin Streams.
    const rows: unknown = JSON.parse(
      cv('api4 Contact.get --in=json', {
        input: JSON.stringify({
          select: ['id'],
          where: [['external_identifier', '=', 'berlinstreams-demo']],
          limit: 1,
        }),
      }),
    );
    const id = Array.isArray(rows) ? fixtureId(rows[0]) : undefined;
    if (id === undefined) {
      throw new Error('Demo contact is missing. Run bun run fixtures before capturing contacts.');
    }
    demoCid = id;
  }
  return String(demoCid);
}

/** Resolve fixture IDs in catalog URLs against the active demo installation. */
export function resolveFixturePath(path: string): string | undefined {
  if (path.includes('{demoContact}')) return path.replace('{demoContact}', demoContactId());
  for (const [token, entity] of [
    ['{demoContribution}', 'ContributionPage'],
    ['{demoEvent}', 'Event'],
  ] as const) {
    if (!path.includes(token)) continue;
    const id = demoRecordId(entity);
    return id === undefined ? undefined : path.replace(token, String(id));
  }
  return path;
}

export function assertInstanceUp(): void {
  try {
    execDocker('echo ok', { timeout: 5000 });
  } catch {
    throw new Error(
      `CiviCRM instance ${COMPOSE_PROJECT} is unavailable. Start the dev stack with ckup.`,
    );
  }
}

export function preserveThemeSettings() {
  const keys = ['theme_backend', 'theme_frontend', 'riverlea_dark_mode_frontend'];
  const values: unknown = JSON.parse(
    cv(
      `ev 'echo json_encode(array_map([Civi::settings(), "getExplicit"], ${JSON.stringify(keys)}));'`,
    ),
  );
  if (
    !Array.isArray(values) ||
    values.length !== keys.length ||
    !values.every((value) => value === null || typeof value === 'string')
  ) {
    throw new Error('Cannot read site theme settings before capture.');
  }
  return () => {
    const errors: unknown[] = [];
    for (const [i, name] of keys.entries()) {
      try {
        if (values[i] === null) {
          cv(`ev 'Civi::settings()->revert("${name}");'`);
        } else {
          cv(
            `ev 'Civi::settings()->set("${name}", json_decode(file_get_contents("php://stdin")));'`,
            {
              input: JSON.stringify(values[i]),
            },
          );
        }
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length)
      throw new AggregateError(errors, 'Could not restore all site theme settings.');
  };
}

export function setTheme(streamName: string): void {
  cv(
    `ev 'Civi::settings()->set("theme_backend", "${streamName}"); Civi::settings()->set("theme_frontend", "${streamName}");'`,
  );
}

/** The personal appearance setting can follow the browser color scheme. Public forms use Riverlea's setting. */
export function setFrontendDarkMode(mode: 'light' | 'dark'): void {
  cv(`ev 'Civi::settings()->set("riverlea_dark_mode_frontend", "${mode}");'`);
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
  await page.waitForFunction(
    () =>
      Number(window.CRM?.config?.cid) > 0 && !document.querySelector('form input[type="password"]'),
    undefined,
    { timeout: 15000 },
  );
}

/** Where global-setup stores the authenticated session for reuse. */
export const STORAGE_STATE = process.env.BERLIN_CAPTURE_AUTH ?? 'tests/.auth/admin.json';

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
    if (await page.locator('form input[type="password"]').first().isVisible()) {
      throw new Error('The requested page still requires login after authentication.');
    }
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
