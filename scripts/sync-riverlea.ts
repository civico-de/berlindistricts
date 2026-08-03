#!/usr/bin/env bun
/**
 * Sync the running container's Riverlea source into extracted/riverlea-src
 * so the checks (coverage/references/contrast/drift) compare against the
 * CiviCRM version that is actually deployed — the local civicrm-core
 * checkout may be older or parked on a work branch.
 *
 * Usage: npm run sync:riverlea   (instance must be running)
 * The checks' source locator prefers this cache over local checkouts.
 */

import { execSync } from 'child_process';
import { mkdirSync, rmSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { assertInstanceUp, COMPOSE_PROJECT, cv } from './lib/civi';

const DEST = resolve(dirname(fileURLToPath(import.meta.url)), '../extracted/riverlea-src');

assertInstanceUp();

rmSync(DEST, { recursive: true, force: true });
mkdirSync(dirname(DEST), { recursive: true });
execSync(`docker compose -p ${COMPOSE_PROJECT} cp app:/var/www/html/core/ext/riverlea ${DEST}`, {
  encoding: 'utf-8',
  timeout: 60000,
});

// The repo is mounted as an extension — prune everything CiviCRM's
// extension scanner or PHP loader could pick up (info.xml, *.php), so
// the cache can never shadow the real Riverlea (fatal: redeclare).
execSync(`find ${DEST} -name '*.php' -delete -o -name '*.xml' -delete -o -name '*.js' -delete`, {
  encoding: 'utf-8',
});

const version = cv(`ev 'echo CRM_Utils_System::version();'`).trim();
writeFileSync(resolve(DEST, 'VERSION'), `${version}\n`);
console.log(
  `✅ Riverlea source synced from container (CiviCRM ${version}) → extracted/riverlea-src`,
);
console.log(
  '   Review drift: npm run check:drift — then npm run check:drift:update + commit the snapshot.',
);
