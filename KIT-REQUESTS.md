# Kit requests

Gaps found while the design kit was put on this site. No kit file was changed here. Each entry says what this site does until the kit is updated.

| What | Where | Without it | Done here |
|---|---|---|---|
| Import a pasted link of the old charts studio, `studio.html#style=<code>` | `studio/codec.js`, `importText` | The pattern stops at the `=`, so nothing is taken from a pasted old link | Opening such a link works: `site/public/studio.html` removes `style=` |
| A clean-up function for guide sections | `pages/article.js` returns no `destroy` | A chart in a guide would stay alive after the reader leaves | `site/src/live/live-demo.ts` stops the demo when it leaves the page |
| A heading between the page title and the live demo | `pages/item.js` | axe reports `heading-order`, moderate: `h1`, then the `h3` of the chart | Nothing |
| Types for `controls.js` and `studio/*.js` | next to the other `.d.ts` files | A TypeScript site has to describe them itself | `site/src/controls.ts` and `site/src/studio/types.ts` |
