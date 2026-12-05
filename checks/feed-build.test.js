import { expect, test } from 'bun:test';
import { checkFeedBuild } from '../scripts/lib/check-feed-build';

test('the compiled feed matches its shipped template, controller and data service', () => {
  expect(checkFeedBuild).not.toThrow();
});
