# Mockup assets

`tailwind.min.js` is the Tailwind Play CDN build 3.4.17, taken verbatim from
`https://cdn.tailwindcss.com`. Tailwind CSS is MIT licensed, © Tailwind Labs
Inc. The mockups load it from here because the CI runner has no route to that
CDN: without the utility classes the pages render unstyled, and the
accessibility specs then measure colours the design never uses.

Refresh by downloading the same URL again and noting the new version here.

## Fonts

`fonts/` holds the web fonts the mockups declare, for the same reason: the
pages must render in their real typefaces without a route to a font CDN. Every
mockup links `fonts/fonts.css`; the browser downloads only the faces a page
actually uses.

The files come from the [fontsource](https://fontsource.org/) packages —
variable latin woff2 where the family has a variable release, otherwise the
individual static weights. `fonts/PROVENANCE.md` lists package, version and
license per family and is written by the same script that copies the files.

Regenerate after a font change with:

```bash
bun scripts/vendor-mockup-fonts.ts
```

The script installs the packages into a temporary directory, copies the latin
woff2 into `fonts/`, and derives `fonts.css` from each package's own
`@font-face` metadata — weight ranges and unicode ranges are never hand-written.
It declares each family under its plain name (`Inter`, not `Inter Variable`), so
the `font-family` declarations in the mockups need no translation. Families and
the axis to ship are listed at the top of the script.
