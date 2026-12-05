# berlindistricts

Berlin Districts provides Riverlea themes for CiviCRM Standalone 6.20.x with AdminUI and an integrated sidebar. Its extension key is `berlindistricts`. The source of truth is
`scripts/lib/stream-definitions.ts`; `streams/`, `managed/`, and the generated
font map are outputs.

## Work in this repository

- Edit definitions, then run `npm run build`; do not hand-edit generated files.
- Prefer Riverlea variables. Add custom CSS only when the upstream variable
  system cannot express the design.
- Keep font assets local.
- Treat upstream Riverlea variable changes as schema drift and review the
  committed snapshot before updating it.

## Verify

```bash
bun install
npm run check
npm run build
npm run typecheck
```

For live work, run `../../core/civikitchen/scaffold/ckup --wait --wait-timeout 900` from the extension root. The proxy serves CiviCRM at `http://berlindistricts.localhost`. Run `bun run fixtures` to install examples for the accessibility and visual tests. Use `npm run flush`, not plain `cv flush`, because
the script also changes stream modification dates and invalidates browser asset
URLs.

Playwright `--grep` matches project, file, `describe` and test title joined with
spaces; the `›` separator from the reporter never appears in that string.

Read `docs/ARCHITECTURE.md` for the full generation model, Docker workflow,
checks, known Riverlea limitations, and design procedure. Track upstream
workarounds in `docs/upstream-issues.md`.
