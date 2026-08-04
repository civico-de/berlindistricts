#!/usr/bin/env node
/**
 * Generate standalone design pages from extracted CiviCRM HTML.
 *
 * Takes the extracted HTML (which has absolute URLs to Docker CSS)
 * and injects the stream CSS as an override. The pages load their
 * base styling from the running Docker instance and apply the stream
 * on top.
 *
 * Prerequisites: Docker running on localhost:8080
 *
 * Usage: node scripts/generate-design-pages.js [stream-name]
 *   Default: neukoelln
 *
 * Output: design/{stream-name}/{page-name}.html
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { resolve, dirname, basename } from 'path';
import { fileURLToPath } from 'url';
import process from 'node:process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const streamName = process.argv[2] || 'neukoelln';
const HTML_DIR = resolve(__dirname, '../extracted/html');
const STREAM_DIR = resolve(__dirname, `../streams/${streamName}`);
const OUT_DIR = resolve(__dirname, `../design/${streamName}`);

function main() {
  if (
    !existsSync(HTML_DIR) ||
    readdirSync(HTML_DIR).filter((f) => f.endsWith('.html')).length === 0
  ) {
    console.error('No extracted HTML found. Run: npm run extract');
    process.exit(1);
  }
  if (!existsSync(resolve(STREAM_DIR, '_main.css'))) {
    console.error(`Stream "${streamName}" not found at ${STREAM_DIR}`);
    process.exit(1);
  }

  mkdirSync(OUT_DIR, { recursive: true });

  // Load stream CSS
  const streamCss = readFileSync(resolve(STREAM_DIR, '_main.css'), 'utf-8');
  const darkCss = existsSync(resolve(STREAM_DIR, '_dark.css'))
    ? readFileSync(resolve(STREAM_DIR, '_dark.css'), 'utf-8')
    : '';
  const fontsCss = existsSync(resolve(STREAM_DIR, 'fonts.css'))
    ? readFileSync(resolve(STREAM_DIR, 'fonts.css'), 'utf-8')
    : '';

  const htmlFiles = readdirSync(HTML_DIR).filter((f) => f.endsWith('.html'));
  console.log(`Generating design pages for stream: ${streamName}`);
  console.log(`Found ${htmlFiles.length} extracted pages\n`);

  const pageList = [];

  for (const file of htmlFiles) {
    const pageName = basename(file, '.html');
    let rawHtml = readFileSync(resolve(HTML_DIR, file), 'utf-8');

    // Inject stream CSS + toolbar right before </head>
    const injection = `
  <!-- Berlin Streams: ${streamName} -->
  <style id="stream-fonts">
${fontsCss}
  </style>
  <style id="stream-css">
${streamCss}
  </style>
  <style id="dark-mode-stream" media="not all">
${darkCss}
  </style>
  <style id="design-toolbar-css">
    .design-toolbar {
      position: fixed; top: 0; left: 0; right: 0; z-index: 100000;
      display: flex; align-items: center; gap: 10px; padding: 6px 14px;
      background: #111; color: #eee; font: 12px/1.4 system-ui, sans-serif;
      border-bottom: 2px solid #333; box-shadow: 0 2px 8px rgba(0,0,0,.3);
    }
    .design-toolbar select, .design-toolbar button {
      font: inherit; padding: 4px 8px; background: #222; color: #eee;
      border: 1px solid #444; border-radius: 3px; cursor: pointer;
    }
    .design-toolbar button:hover { border-color: #888; }
    .design-toolbar button.active { background: #4a4a8a; border-color: #6a6aaa; }
    .design-toolbar .spacer { flex: 1; }
    .design-toolbar .label { color: #888; font-size: 11px; }
    body { margin-top: 36px !important; }
  </style>
`;

    const toolbarHtml = `
  <div class="design-toolbar">
    <span style="font-weight:700;letter-spacing:0.05em;text-transform:uppercase;">BS</span>
    <span class="label">Stream:</span>
    <span style="color:#ff8a65;font-weight:600;">${streamName}</span>
    <span class="label">Page:</span>
    <select onchange="location.href=this.value+'.html'">
      ${htmlFiles
        .map((f) => {
          const n = basename(f, '.html');
          return `<option value="${n}"${n === pageName ? ' selected' : ''}>${n}</option>`;
        })
        .join('\n      ')}
    </select>
    <div class="spacer"></div>
    <button id="darkToggle" onclick="toggleDark()">Dark Mode</button>
    <button onclick="this.parentElement.style.display='none';document.body.style.marginTop='0'">Hide</button>
  </div>
  <script>
    let isDark = false;
    function toggleDark() {
      isDark = !isDark;
      const ds = document.getElementById('dark-mode-stream');
      if (ds) ds.media = isDark ? 'all' : 'not all';
      const btn = document.getElementById('darkToggle');
      btn.classList.toggle('active', isDark);
      btn.textContent = isDark ? 'Light Mode' : 'Dark Mode';
    }
  </script>
`;

    // Inject CSS before </head>
    rawHtml = rawHtml.replace('</head>', injection + '</head>');

    // Inject toolbar right after <body...>
    rawHtml = rawHtml.replace(/(<body[^>]*>)/i, '$1\n' + toolbarHtml);

    writeFileSync(resolve(OUT_DIR, `${pageName}.html`), rawHtml);
    const sizeKB = (rawHtml.length / 1024).toFixed(0);
    console.log(`  ${pageName}.html (${sizeKB}KB)`);
    pageList.push(pageName);
  }

  // Generate index
  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${streamName} — Berlin Streams Design</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 800px; margin: 40px auto; padding: 0 20px; color: #1a1a1a; }
    h1 { font-size: 1.8rem; margin-bottom: 4px; }
    .sub { color: #666; margin-bottom: 32px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
    .card { display: block; padding: 16px; border: 2px solid #1a1a1a; text-decoration: none; color: #1a1a1a;
            font-weight: 600; text-transform: uppercase; font-size: 13px; letter-spacing: 0.04em; }
    .card:hover { background: #f0f0f0; }
    .note { margin-top: 32px; padding: 16px; background: #fff3e0; border-left: 4px solid #BF360C; font-size: 14px; color: #333; }
  </style>
</head>
<body>
  <h1>${streamName}</h1>
  <p class="sub">${pageList.length} CiviCRM pages — requires Docker on localhost:8080 for CSS/fonts</p>
  <div class="grid">
    ${pageList.map((p) => `<a class="card" href="${p}.html">${p}</a>`).join('\n    ')}
  </div>
  <div class="note">
    These pages load CSS from Docker (localhost:8080). Make sure the container is running.<br>
    The stream CSS (${streamName}) is injected inline. Edit <code>streams/${streamName}/_main.css</code> and regenerate with <code>npm run design</code>.
  </div>
</body>
</html>`;

  writeFileSync(resolve(OUT_DIR, 'index.html'), indexHtml);
  console.log(`\n  index.html`);
  console.log(`\nDone. Open: http://localhost:8789/design/${streamName}/index.html`);
  console.log('(requires Docker on :8080 and HTTP server on :8789)');
}

main();
