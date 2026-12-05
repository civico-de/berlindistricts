# Mockup assets

The mockups load Tailwind and web fonts locally so they also render offline. `tailwind.min.js` contains Tailwind Play CDN 3.4.17. Its MIT license accompanies the script. [Tailwind 3.4.17](https://cdn.tailwindcss.com/3.4.17) · [License](tailwind-license.txt)

## Fonts

`fonts/fonts.css` declares the Latin WOFF2 faces used by the mockups. The font inventory records each family, package, version and license. Each family has a copy of the copyright notice and license shipped with that package. [Inventory](fonts/PROVENANCE.md) · [Font licenses](fonts/licenses/)

To regenerate the files from the pinned Fontsource packages, run this command from the extension root.

```sh
bun scripts/vendor-mockup-fonts.ts
```
