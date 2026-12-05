import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CAPTURE_VIEWPORT,
  DARK_MODES,
  FAMILIES,
  PAGES,
  STREAMS,
  type StreamMeta,
} from './lib/catalog';

const titles: Record<string, string> = {
  'admin-membership-types': 'Membership types',
  'account-menu': 'Account menu',
  'dashboard': 'Dashboard',
  'contact': 'Contact summary',
  'search': 'Contact search',
  'contributions': 'Contribution search',
  'memberships': 'Membership search',
  'admin': 'Administration',
  'settings': 'Display preferences',
  'new-contact': 'New contact',
  'event-manage': 'Manage events',
  'searchkit-table': 'Contact directory',
  'searchkit-admin': 'Saved searches',
  'searchkit-create': 'SearchKit builder',
  'formbuilder': 'FormBuilder',
  'afform-demo': 'Contact form',
  'dresscode': 'DressCode component gallery',
  'public-contribution': 'Donation form',
  'public-event-info': 'Event information',
  'public-event-register': 'Event registration',
};

export function galleryScreens(manifest: unknown): string[] {
  if (
    !manifest ||
    typeof manifest !== 'object' ||
    !('locale' in manifest) ||
    manifest.locale !== 'en_US' ||
    !('images' in manifest) ||
    !Array.isArray(manifest.images) ||
    !manifest.images.every((name) => typeof name === 'string')
  ) {
    throw new Error('Expected an en_US capture.json with an images list from screenshots:english.');
  }
  const images = new Set<string>(manifest.images);
  if (images.size !== manifest.images.length) throw new Error('Duplicate image in capture.json.');
  const screens: string[] = [];
  const problems: string[] = [];
  for (const { name } of PAGES) {
    const paths = STREAMS.flatMap((stream) =>
      DARK_MODES.map((mode) => `${stream}/${mode}/${name}.png`),
    );
    const missing = paths.filter((path) => !images.delete(path));
    // DressCode is an optional CiviCRM extension. A captured screen must cover every palette and mode.
    if (name === 'dresscode' && missing.length === paths.length) continue;
    if (missing.length) problems.push(...missing.map((path) => `Missing ${path}`));
    if (!titles[name]) problems.push(`Missing screen title for ${name}`);
    screens.push(name);
  }
  problems.push(...[...images].map((path) => `Unexpected image ${path}`));
  if (problems.length) throw new Error(problems.join('\n'));
  return screens;
}

function slug(stream: StreamMeta): string {
  return `${stream.family.toLowerCase().replaceAll(' ', '-').replaceAll('ö', 'oe')}-${stream.color.toLowerCase()}`;
}

const viewerAssets =
  '<link rel="stylesheet" href="../viewer/screenshot.css">\n<script defer src="../viewer/screenshot.js"></script>';

function palettePage(stream: StreamMeta, screens: string[], order: number): string {
  const section = screens.map((name) => {
    const title = titles[name];
    const pictures = DARK_MODES.map((mode) => {
      const file = `images/${slug(stream)}/${mode}/${name}.webp`;
      return `[![${title}, ${stream.label}, ${mode} mode](${file})](${file})`;
    });
    return `## ${title}\n\n| Light | Dark |\n| --- | --- |\n| ${pictures.join(' | ')} |`;
  });
  return `---\norder: ${order}\n---\n\n# ${stream.label}\n\nSelect a screenshot to enlarge it.\n\n${section.join('\n\n')}\n\n${viewerAssets}\n`;
}

export function exportHandbookGallery(source: string, destination: string): void {
  const root = realpathSync(source);
  const output = existsSync(destination)
    ? realpathSync(destination)
    : join(realpathSync(dirname(destination)), basename(destination));
  const inside = (parent: string, child: string) => {
    const path = relative(parent, child);
    return path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path);
  };
  if (inside(root, output) || inside(output, root)) {
    throw new Error('The capture and handbook gallery directories must be separate.');
  }
  const screens = galleryScreens(JSON.parse(readFileSync(join(root, 'capture.json'), 'utf8')));
  const viewportScreens = new Set(
    PAGES.filter((page) => !page.publicSelector).map((page) => page.name),
  );
  const entries = FAMILIES.flatMap((family) =>
    family.streams.flatMap((stream) =>
      DARK_MODES.flatMap((mode) =>
        screens.map((name) => ({
          cropToViewport: viewportScreens.has(name),
          png: join(root, stream.id, mode, name + '.png'),
          webp: join('images', slug(stream), mode, name + '.webp'),
        })),
      ),
    ),
  );
  const missing = entries.filter(
    ({ png }) => !statSync(png, { throwIfNoEntry: false })?.isFile() || realpathSync(png) !== png,
  );
  if (missing.length)
    throw new Error(
      missing.map(({ png }) => `Missing regular capture ${relative(root, png)}`).join('\n'),
    );

  const stage = mkdtempSync(join(dirname(destination), '.gallery-'));
  const next = join(stage, 'new');
  const previous = join(stage, 'previous');
  try {
    for (const { png, webp, cropToViewport } of entries) {
      const target = join(next, webp);
      mkdirSync(dirname(target), { recursive: true });
      // Older captures include the page below the fixed sidebar.
      const crop = cropToViewport
        ? ['-crop', '0', '0', String(CAPTURE_VIEWPORT.width), String(CAPTURE_VIEWPORT.height)]
        : [];
      execFileSync('cwebp', ['-quiet', '-z', '3', '-metadata', 'none', ...crop, png, '-o', target]);
    }
    const index = [
      '---',
      'order: 40',
      '---',
      '',
      '# Screenshot gallery',
      '',
      'Open a palette name to see staff screens, public forms and the dashboard side by side in light and dark mode. Select a thumbnail to view it at full size. The English demo uses synthetic records.',
      '',
    ];
    let order = 0;
    for (const family of FAMILIES) {
      const links = family.streams.map((stream) => `[${stream.color}](${slug(stream)}.md)`);
      const previews = family.streams.map((stream) => {
        const id = slug(stream);
        writeFileSync(join(next, id + '.md'), palettePage(stream, screens, ++order));
        const lead = screens[0];
        const image = `images/${id}/light/${lead}.webp`;
        return `[![${titles[lead]}, ${stream.label}, light mode](${image})](${image})`;
      });
      index.push(
        '## ' + family.label,
        '',
        `| ${links.join(' | ')} |`,
        `| ${links.map(() => '---').join(' | ')} |`,
        `| ${previews.join(' | ')} |`,
        '',
      );
    }
    writeFileSync(join(next, 'index.md'), [...index, viewerAssets, ''].join('\n'));
    if (existsSync(destination)) renameSync(destination, previous);
    try {
      renameSync(next, destination);
    } catch (error) {
      if (existsSync(previous)) renameSync(previous, destination);
      throw error;
    }
  } finally {
    // Keep the previous gallery recoverable if restoring it also failed.
    if (existsSync(destination) || !existsSync(previous))
      rmSync(stage, { recursive: true, force: true });
  }
  console.log(`Exported ${entries.length} English screenshots to ${destination}`);
}

if (import.meta.main) {
  const [source, ...extra] = process.argv.slice(2);
  if (!source || extra.length)
    throw new Error('Usage: bun run screenshots:handbook <english-capture-directory>');
  exportHandbookGallery(
    resolve(source),
    fileURLToPath(new URL('../docs/handbook/gallery', import.meta.url)),
  );
}
