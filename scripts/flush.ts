#!/usr/bin/env bun
/**
 * cv flush plus a bump of the streams' modified_date: Riverlea keys its asset
 * URLs on it, so file edits alone leave browsers on the cached river.css
 * (docs/upstream-issues.md #9).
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
