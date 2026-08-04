/**
 * Berlin Streams Preview Controller
 *
 * Manages the iframe preview: loads extracted CiviCRM HTML,
 * swaps stream CSS, toggles dark mode, and inspects CSS variables.
 */

const pagePicker = document.getElementById('pagePicker');
const streamPicker = document.getElementById('streamPicker');
const darkToggle = document.getElementById('darkToggle');
const varsToggle = document.getElementById('varsToggle');
const previewFrame = document.getElementById('previewFrame');
const sidebar = document.getElementById('sidebar');
const varList = document.getElementById('varList');
const status = document.getElementById('status');

let isDark = false;
let showVars = false;
let variableMap = null;

// Page-specific CSS mapping
const PAGE_CSS = {
  dashboard: '../extracted/css/dashboard.css',
  contact: '../extracted/css/contactSummary.css',
  admin: '../extracted/css/admin.css',
  search: '../extracted/css/searchForm.css',
};

// Initialize
previewFrame.src = 'frame.html';
previewFrame.addEventListener('load', () => {
  loadPage(pagePicker.value);
});

// Load variable map
fetch('../extracted/css/riverlea-variable-map.json')
  .then((r) => r.json())
  .then((data) => {
    variableMap = data;
  })
  .catch(() => {
    console.warn('Variable map not found — run: node scripts/extract-css.js');
  });

// Event listeners
pagePicker.addEventListener('change', () => loadPage(pagePicker.value));
streamPicker.addEventListener('change', () => loadStream(streamPicker.value));
darkToggle.addEventListener('click', toggleDark);
varsToggle.addEventListener('click', toggleVars);

async function loadPage(pageName) {
  const frameDoc = previewFrame.contentDocument;
  if (!frameDoc) return;

  setStatus(`Loading ${pageName}...`);

  try {
    const resp = await fetch(`../extracted/html/${pageName}.html`);
    if (!resp.ok) throw new Error(`${resp.status} — run: npm run extract`);
    const html = await resp.text();

    // Parse the extracted HTML and inject the body content
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    // Get the CiviCRM content area
    const body = doc.body;
    const inject = frameDoc.getElementById('content-inject');
    if (inject && body) {
      inject.replaceChildren(
        ...[...body.childNodes].map((node) => frameDoc.importNode(node, true)),
      );
    }

    // Copy body classes
    if (body) {
      frameDoc.body.className = body.className || 'path-civicrm';
    }

    // Set page-specific CSS
    const pageCssLink = frameDoc.getElementById('css-page');
    if (pageCssLink) {
      pageCssLink.href = PAGE_CSS[pageName] || '';
    }

    setStatus(`Loaded: ${pageName}`);
    if (showVars) updateVarInspector();
  } catch (e) {
    setStatus(`Error: ${e.message}`);
    const inject = frameDoc.getElementById('content-inject');
    if (inject) {
      const box = frameDoc.createElement('div');
      box.style.cssText = 'padding:40px; font-family:system-ui;';

      const heading = frameDoc.createElement('h2');
      heading.style.color = '#c00';
      heading.textContent = 'HTML not found';

      const missing = frameDoc.createElement('p');
      missing.style.color = '#666';
      missing.append('Could not load ');
      const code = frameDoc.createElement('code');
      code.textContent = `extracted/html/${pageName}.html`;
      missing.append(code);

      const hint = frameDoc.createElement('p');
      hint.style.cssText = 'color:#888; margin-top:12px;';
      hint.textContent = 'Run the extraction script first:';

      const cmd = frameDoc.createElement('pre');
      cmd.style.cssText = 'background:#f0f0f0; padding:12px; border-radius:4px; margin-top:8px;';
      cmd.textContent = 'npm run extract';

      box.append(heading, missing, hint, cmd);
      inject.replaceChildren(box);
    }
  }
}

function loadStream(streamName) {
  const frameDoc = previewFrame.contentDocument;
  if (!frameDoc) return;

  const streamLink = frameDoc.getElementById('css-stream');
  const fontsLink = frameDoc.getElementById('css-fonts');
  const darkLink = frameDoc.getElementById('css-stream-dark');

  if (!streamName) {
    // Default Riverlea — no stream overlay
    if (streamLink) streamLink.href = '';
    if (fontsLink) fontsLink.href = '';
    if (darkLink) {
      darkLink.href = '';
      darkLink.disabled = true;
    }
    setStatus('Stream: Riverlea Default');
  } else {
    const base = `../streams/${streamName}/`;
    if (streamLink) streamLink.href = `${base}_main.css`;
    if (fontsLink) fontsLink.href = `${base}fonts.css`;
    if (darkLink) {
      darkLink.href = `${base}_dark.css`;
      darkLink.disabled = !isDark;
    }
    setStatus(`Stream: ${streamName}${isDark ? ' (dark)' : ''}`);
  }

  if (showVars) setTimeout(updateVarInspector, 100);
}

function toggleDark() {
  isDark = !isDark;
  darkToggle.classList.toggle('active', isDark);
  darkToggle.textContent = isDark ? 'Light Mode' : 'Dark Mode';

  const frameDoc = previewFrame.contentDocument;
  if (!frameDoc) return;

  const coreDark = frameDoc.getElementById('css-core-dark');
  const streamDark = frameDoc.getElementById('css-stream-dark');

  if (coreDark) coreDark.disabled = !isDark;
  if (streamDark) streamDark.disabled = !isDark;

  setStatus(`Mode: ${isDark ? 'dark' : 'light'}`);
  if (showVars) setTimeout(updateVarInspector, 100);
}

function toggleVars() {
  showVars = !showVars;
  varsToggle.classList.toggle('active', showVars);
  sidebar.style.display = showVars ? 'block' : 'none';
  if (showVars) updateVarInspector();
}

function updateVarInspector() {
  if (!variableMap) {
    const note = document.createElement('p');
    note.textContent = 'Variable map not loaded.';
    varList.replaceChildren(note);
    return;
  }

  const frameDoc = previewFrame.contentDocument;
  if (!frameDoc) return;

  const computed = frameDoc.defaultView.getComputedStyle(frameDoc.documentElement);
  const categories = {};

  for (const v of variableMap.variables) {
    const cat = v.category;
    if (!categories[cat]) categories[cat] = [];
    const val = computed.getPropertyValue(v.name).trim() || v.defaultValue;
    categories[cat].push({ name: v.name, value: val, defaultValue: v.defaultValue });
  }

  const rows = [];
  for (const [cat, vars] of Object.entries(categories)) {
    const heading = document.createElement('h2');
    heading.textContent = `${cat} (${vars.length})`;
    rows.push(heading);

    for (const v of vars) {
      const row = document.createElement('div');
      row.className = 'var-row';

      if (/^#|^rgb|^hsl|^var\(--crm-c-/.test(v.value)) {
        const swatch = document.createElement('span');
        swatch.className = 'var-swatch';
        swatch.style.background = v.value;
        row.append(swatch);
      }

      const name = document.createElement('span');
      name.className = 'var-name';
      if (v.value !== v.defaultValue) name.style.color = '#e0c060';
      name.title = v.name;
      name.textContent = v.name.replace('--crm-', '');

      const value = document.createElement('span');
      value.className = 'var-value';
      value.title = v.value;
      value.textContent = v.value;

      row.append(name, value);
      rows.push(row);
    }
  }

  varList.replaceChildren(...rows);
}

function setStatus(msg) {
  status.textContent = msg;
}
