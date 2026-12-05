#!/usr/bin/env bun
/** Install the same demo fixtures used by hosted sites. */
import { assertInstanceUp, cv } from './lib/civi';

assertInstanceUp();
console.log(cv('scr ext/berlindistricts/demo/seed.php', { timeout: 180000 }).trim());
const dressCode = cv('api4 Extension.get --in=json', {
  input: JSON.stringify({select: ['id'], where: [['key', '=', 'dresscode'], ['status', '=', 'installed']]}),
});
if (!JSON.parse(dressCode).length) console.warn('DressCode is unavailable. The optional component gallery will be skipped.');
cv('flush');
