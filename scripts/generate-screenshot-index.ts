#!/usr/bin/env bun
/**
 * Generate screenshots/index.html — the browsable catalog over the visual
 * regression screenshots. Called by tests/visual-regression.spec.ts after
 * a run, or standalone: npm run screenshots:index
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DARK_MODES, PAGES, STREAMS } from './lib/catalog';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Returns the written index path, or null when screenshots/ is missing. */
export function generateIndex(): string | null {
  const screenshotsDir = path.resolve(__dirname, '../screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    return null;
  }

  let html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>Berlin Streams — Visual Catalog</title>
<style>
  body { font-family: system-ui; margin: 0; padding: 20px; background: #f5f5f5; }
  h1 { margin: 0 0 10px; }
  .stream-section { margin: 20px 0; }
  .stream-section h2 { margin: 0 0 10px; font-size: 18px; }
  .mode-row { display: flex; gap: 10px; margin-bottom: 10px; }
  .mode-row h3 { width: 80px; margin: 0; font-size: 14px; padding-top: 5px; }
  .screenshots { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 10px; }
  .screenshot { flex-shrink: 0; }
  .screenshot img { width: 280px; border: 1px solid #ddd; border-radius: 4px; cursor: pointer; transition: transform 0.2s; }
  .screenshot img:hover { transform: scale(1.02); }
  .screenshot p { margin: 4px 0 0; font-size: 11px; color: #666; }
  .fullscreen { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.9); z-index: 100; display: none; align-items: center; justify-content: center; }
  .fullscreen img { max-width: 95vw; max-height: 95vh; object-fit: contain; }
  .fullscreen.active { display: flex; }
</style></head><body>
<h1>Berlin Streams — Visual Regression Catalog</h1>
<p>Generated: ${new Date().toISOString()}</p>
<div class="fullscreen" onclick="this.classList.remove('active')"><img id="fullImg"></div>\n`;

  for (const stream of STREAMS) {
    html += `<div class="stream-section"><h2>${stream}</h2>\n`;
    for (const mode of DARK_MODES) {
      html += `<div class="mode-row"><h3>${mode}</h3><div class="screenshots">\n`;
      for (const p of PAGES) {
        const imgPath = `${stream}/${mode}/${p.name}.png`;
        if (fs.existsSync(path.join(screenshotsDir, imgPath))) {
          html += `<div class="screenshot"><img src="${imgPath}" loading="lazy" onclick="document.getElementById('fullImg').src=this.src;document.querySelector('.fullscreen').classList.add('active')" /><p>${p.name}</p></div>\n`;
        }
      }
      html += `</div></div>\n`;
    }
    html += `</div>\n`;
  }

  html += `</body></html>`;
  const out = path.join(screenshotsDir, 'index.html');
  fs.writeFileSync(out, html);
  return out;
}

if (import.meta.main) {
  const out = generateIndex();
  console.log(out ? `✅ ${out}` : 'No screenshots/ directory — nothing to index.');
}
