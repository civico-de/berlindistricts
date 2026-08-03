#!/usr/bin/env bun
/**
 * Flush the dev instance AND bust browser caches for stream CSS.
 *
 * `cv flush` alone rebuilds the server-side assets, but Riverlea's asset
 * URLs are keyed on the streams' modified_date — file edits don't move it,
 * so browsers keep serving the old river.css from HTTP cache. Bumping the
 * timestamps changes the URLs (see docs/upstream-issues.md #9).
 *
 * Usage: npm run flush   (other instance: CK_COMPOSE_PROJECT=berlinnav npm run flush)
 */

import { assertInstanceUp, cv, flush } from './lib/civi';

assertInstanceUp();
// cv sql takes the statement on stdin, not as an argument
cv('sql', { input: 'UPDATE civicrm_riverlea_stream SET modified_date = NOW();' });
flush();
console.log(
  '✅ Flushed + stream timestamps bumped — asset URLs changed, browsers refetch on normal reload.',
);
