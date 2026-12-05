#!/usr/bin/env bun
/**
 * Generate screenshots/index.html — the browsable catalog over the visual
 * regression screenshots. Called by tests/visual-regression.spec.ts after
 * a run, or standalone: npm run screenshots:index
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DARK_MODES, FAMILIES, PAGES } from './lib/catalog';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Build the catalog from the screenshots present on disk. */
export function generateIndex(): string {
  const screenshotsDir = path.resolve(__dirname, '../screenshots');
  let imageCount = 0;

  let html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Berlin Districts — Theme Catalog</title>
<style>
  body { font-family: system-ui; margin: 0; padding: 20px; background: #f5f5f5; }
  h1 { margin: 0 0 10px; }
  .stream-section { margin: 20px 0; }
  .stream-section h2 { margin: 0 0 10px; font-size: 18px; }
  .swatch { display: inline-block; width: .9em; height: .9em; border-radius: 50%; border: 1px solid currentColor; margin-right: .4em; }
  .mode-row { display: flex; gap: 10px; margin-bottom: 10px; }
  .mode-row h4 { width: 80px; margin: 0; font-size: 14px; padding-top: 5px; }
  .screenshots { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 10px; }
  .screenshot { flex: 0 0 min(280px, 85%); align-self: flex-start; background: white; color: #333; font: inherit; text-align: left; padding: 3px; border: 1px solid #bbb; border-radius: 4px; cursor: pointer; }
  .screenshot img { display: block; width: 100%; aspect-ratio: 16 / 10; object-fit: cover; object-position: top; }
  .screenshot span { display: block; padding: 4px; font-size: 13px; }
  button:focus-visible, a:focus-visible { outline: 3px solid #1464b4; outline-offset: -3px; }
  dialog { box-sizing: border-box; max-width: 96vw; max-height: 96vh; padding: 12px; border: 0; border-radius: 4px; }
  dialog::backdrop { background: rgb(0 0 0 / 85%); }
  dialog header { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 8px; }
  dialog strong { margin-right: auto; }
  dialog img { display: block; max-width: 100%; max-height: 78vh; margin: auto; }
  @media (max-width: 640px) { .mode-row { display: block; } .mode-row h4 { margin-bottom: 6px; } }
</style></head><body><main>
<h1>Berlin Districts — Theme Catalog</h1>
<label for="theme-choice">Theme</label> <select id="theme-choice"><option value="">All themes</option>${FAMILIES.map((f) => `<option value="${f.id}">${f.label}</option>`).join('')}</select>
<dialog aria-labelledby="preview-title"><header><strong id="preview-title"></strong><time id="image-updated"></time><a id="original">Full-size image</a><button type="button" autofocus>Close</button></header><img alt="" id="fullImg"></dialog>\n`;

  for (const family of FAMILIES) {
    html += `<section class="stream-section" id="${family.id}"><h2>${family.label}</h2>
      <label>Color <select class="color-choice" aria-label="${family.label} color"><option value="">All colors</option>
      ${family.streams.map((s) => `<option value="${s.id}">${s.color}</option>`).join('')}</select></label>\n`;
    for (const stream of family.streams) {
      html += `<div data-stream="${stream.id}"><h3><span class="swatch" aria-hidden="true" style="background:${stream.accent}"></span>${stream.color}</h3>\n`;
      for (const mode of DARK_MODES) {
        html += `<div class="mode-row"><h4>${mode}</h4><div class="screenshots">\n`;
        for (const p of PAGES) {
          const imgPath = `${stream.id}/${mode}/${p.name}.png`;
          const image = fs.statSync(path.join(screenshotsDir, imgPath), { throwIfNoEntry: false });
          if (image?.isFile()) {
            imageCount++;
            html += `<button type="button" class="screenshot" data-updated="${image.mtime.toISOString()}" aria-label="${stream.label}, ${mode}, ${p.name}"><img src="${imgPath}?v=${Math.trunc(image.mtimeMs)}" loading="lazy" alt=""><span>${p.name}</span></button>\n`;
          }
        }
        html += `</div></div>\n`;
      }
      html += `</div>\n`;
    }
    html += '</section>';
  }

  html += `</main><script>
    document.querySelector('#theme-choice').addEventListener('change', event => {
      for (const section of document.querySelectorAll('.stream-section')) {
        section.hidden = Boolean(event.target.value) && section.id !== event.target.value;
      }
    });
    for (const picker of document.querySelectorAll('.color-choice')) {
      picker.addEventListener('change', () => {
        for (const group of picker.closest('section').querySelectorAll('[data-stream]')) {
          group.hidden = Boolean(picker.value) && group.dataset.stream !== picker.value;
        }
      });
    }
    const dialog = document.querySelector('dialog');
    document.addEventListener('click', event => {
      const button = event.target.closest('.screenshot');
      if (button) {
        const src = button.querySelector('img').src;
        document.querySelector('#fullImg').src = src;
        document.querySelector('#original').href = src;
        document.querySelector('#preview-title').textContent = button.getAttribute('aria-label');
        const updated = document.querySelector('#image-updated');
        updated.dateTime = button.dataset.updated;
        updated.textContent = 'Image updated ' + new Date(updated.dateTime).toLocaleString();
        dialog.showModal();
      }
    });
    dialog.querySelector('button').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      const rect = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
    });
  </script></body></html>`;
  if (!imageCount) throw new Error('No catalog screenshots found. Run bun run test:visual first.');
  const out = path.join(screenshotsDir, 'index.html');
  fs.writeFileSync(out, html);
  return out;
}

if (import.meta.main) {
  console.log(generateIndex());
}
