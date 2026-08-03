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
      inject.innerHTML = body.innerHTML;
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
      inject.innerHTML = `
        <div style="padding:40px; font-family:system-ui;">
          <h2 style="color:#c00;">HTML not found</h2>
          <p style="color:#666;">Could not load <code>extracted/html/${pageName}.html</code></p>
          <p style="color:#888; margin-top:12px;">Run the extraction script first:</p>
          <pre style="background:#f0f0f0; padding:12px; border-radius:4px; margin-top:8px;">npm run extract</pre>
        </div>
      `;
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
    varList.innerHTML = '<p>Variable map not loaded.</p>';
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

  let html = '';
  for (const [cat, vars] of Object.entries(categories)) {
    html += `<h2>${cat} (${vars.length})</h2>`;
    for (const v of vars) {
      const isColor = /^#|^rgb|^hsl|^var\(--crm-c-/.test(v.value);
      const swatch = isColor
        ? `<span class="var-swatch" style="background:${v.value}"></span>`
        : '';
      const changed = v.value !== v.defaultValue;
      const nameStyle = changed ? 'color:#e0c060' : '';
      html += `
        <div class="var-row">
          ${swatch}
          <span class="var-name" style="${nameStyle}" title="${v.name}">${v.name.replace('--crm-', '')}</span>
          <span class="var-value" title="${v.value}">${v.value}</span>
        </div>`;
    }
  }

  varList.innerHTML = html;
}

function setStatus(msg) {
  status.textContent = msg;
}
