#!/usr/bin/env bun
/**
 * Vendors the latin woff2 the mockups need into mockups/assets/fonts/ and
 * generates fonts.css from the fontsource packages' own @font-face metadata.
 */
import {
  mkdtempSync,
  rmSync,
  mkdirSync,
  copyFileSync,
  cpSync,
  writeFileSync,
  readFileSync,
  readdirSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'mockups', 'assets', 'fonts');
const FONTSOURCE_VERSION = '5.3.0';

/** axis: which variable axis file to ship; italic: mockups request an italic face. */
const FAMILIES: Record<
  string,
  { variable: boolean; axis?: string; italic?: boolean; weights?: number[] }
> = {
  'archivo': { variable: true },
  'bricolage-grotesque': { variable: true },
  'cormorant-garamond': { variable: true },
  'crimson-pro': { variable: true, italic: true },
  'dm-sans': { variable: true },
  'exo-2': { variable: true },
  'geist': { variable: true },
  'geist-mono': { variable: true },
  'ibm-plex-mono': { variable: false, weights: [400, 500, 600] },
  'ibm-plex-sans': { variable: true },
  'inter': { variable: true },
  'manrope': { variable: true },
  'mulish': { variable: true },
  'nunito': { variable: true },
  'orbitron': { variable: true },
  'oswald': { variable: true },
  'outfit': { variable: true },
  'playfair-display': { variable: true },
  'public-sans': { variable: true },
  'red-hat-display': { variable: true },
  'sora': { variable: true },
  'source-sans-3': { variable: true },
  'source-serif-4': { variable: true, axis: 'opsz', italic: true },
  'space-grotesk': { variable: true },
  'teko': { variable: true },
  'work-sans': { variable: true },
};

const pkgName = (slug: string, variable: boolean) =>
  `${variable ? '@fontsource-variable' : '@fontsource'}/${slug}`;

/** Pulls the @font-face block for exactly one generated file out of a fontsource stylesheet. */
function faceFor(css: string, fileBase: string) {
  const blocks = css.split('@font-face').slice(1);
  for (const raw of blocks) {
    const block = raw.slice(0, raw.indexOf('}') + 1);
    if (!block.includes(`${fileBase}.woff2`)) continue;
    const pick = (prop: string) => block.match(new RegExp(`${prop}:\\s*([^;]+);`))?.[1].trim();
    const family = pick('font-family')?.replace(/^'|'$/g, '');
    if (!family) continue;
    return {
      family: family.replace(/ Variable$/, ''),
      style: pick('font-style')!,
      weight: pick('font-weight')!,
      format: block.includes('woff2-variations') ? 'woff2-variations' : 'woff2',
      unicodeRange: pick('unicode-range')!,
    };
  }
  throw new Error(`no @font-face for ${fileBase}`);
}

/** Reads the one field this script needs from a package.json; a missing version is an error. */
function packageVersion(file: string): string {
  const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (typeof parsed === 'object' && parsed !== null && 'version' in parsed) {
    const { version } = parsed;
    if (typeof version === 'string') return version;
  }
  throw new Error(`no version in ${file}`);
}

const work = mkdtempSync(join(homedir(), '.vendor-mockup-fonts-'));
try {
  writeFileSync(join(work, 'package.json'), '{"name":"fontgrab","private":true}\n');
  const specs = Object.entries(FAMILIES).map(
    ([slug, f]) => `${pkgName(slug, f.variable)}@${FONTSOURCE_VERSION}`,
  );
  const install = spawnSync('bun', ['add', '--exact', ...specs], { cwd: work, encoding: 'utf8' });
  if (install.status !== 0) throw new Error(`bun add failed: ${install.stderr}`);

  const staged = join(work, 'fonts');
  mkdirSync(join(staged, 'licenses'), { recursive: true });

  const faces: string[] = [];
  const provenance: string[] = [];

  for (const [slug, f] of Object.entries(FAMILIES)) {
    const pkg = pkgName(slug, f.variable);
    const dir = join(work, 'node_modules', ...pkg.split('/'));
    const version = packageVersion(join(dir, 'package.json'));
    const wanted: Array<{ css: string; base: string }> = [];

    if (f.variable) {
      const axis = f.axis ?? 'wght';
      wanted.push({ css: `${axis}.css`, base: `${slug}-latin-${axis}-normal` });
      if (f.italic)
        wanted.push({ css: `${axis}-italic.css`, base: `${slug}-latin-${axis}-italic` });
    } else {
      for (const w of f.weights!)
        wanted.push({ css: `${w}.css`, base: `${slug}-latin-${w}-normal` });
    }

    for (const { css, base } of wanted) {
      const sheet = readFileSync(join(dir, css), 'utf8');
      const face = faceFor(sheet, base);
      copyFileSync(join(dir, 'files', `${base}.woff2`), join(staged, `${base}.woff2`));
      faces.push(
        `/* ${face.family}${face.style === 'italic' ? ' italic' : ''} — ${pkg}@${version} */\n` +
          `@font-face {\n` +
          `  font-family: '${face.family}';\n` +
          `  font-style: ${face.style};\n` +
          `  font-display: swap;\n` +
          `  font-weight: ${face.weight};\n` +
          `  src: url(./${base}.woff2) format('${face.format}');\n` +
          `  unicode-range: ${face.unicodeRange};\n` +
          `}`,
      );
      if (css === wanted[0].css) {
        const license = readdirSync(dir).find((name) =>
          /^(?:licen[cs]e|ofl)(?:\.(?:txt|md))?$/i.test(name),
        );
        if (!license) throw new Error(`missing licence in ${pkg}@${version}`);
        const licenseText = readFileSync(join(dir, license), 'utf8');
        const kind = /SIL OPEN FONT LICENSE/i.test(licenseText)
          ? 'OFL-1.1'
          : /Apache License/i.test(licenseText)
            ? 'Apache-2.0'
            : null;
        if (!kind) throw new Error(`unrecognised licence text in ${pkg}`);
        copyFileSync(join(dir, license), join(staged, 'licenses', `${slug}.txt`));
        provenance.push(`| ${face.family} | \`${pkg}\` | ${version} | ${kind} |`);
      }
    }
  }

  writeFileSync(
    join(staged, 'fonts.css'),
    `/* Generated by scripts/vendor-mockup-fonts.ts — do not edit by hand. */\n\n${faces.join('\n\n')}\n`,
  );
  writeFileSync(
    join(staged, 'PROVENANCE.md'),
    `| Family | Package | Version | License |\n| --- | --- | --- | --- |\n${provenance.join('\n')}\n`,
  );
  rmSync(OUT, { recursive: true, force: true });
  cpSync(staged, OUT, { recursive: true });
  console.log(`wrote ${faces.length} faces for ${Object.keys(FAMILIES).length} families to ${OUT}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
