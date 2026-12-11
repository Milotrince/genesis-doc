# Genesis World documentation content

This repository contains pages, translations, media, diagram specifications, and interactive examples for Genesis World.
The production site's presentation and publishing tools live in a separate private repository.

## Contributing

Read `STYLE_GUIDE.md` before editing a page. Install Node 24 and uv, then run `npm ci`.
Check out the commit in `genesis-world.ref` in an engine checkout and set `GENESIS_SRC` to its absolute path.

```sh
npm run check
npm start
npm run build
```

The public preview uses the standard Docusaurus theme. It renders interactive examples with neutral controls and lists diagram nodes and edges.
The branded site uses the same content with its own diagram renderer and styles. The preview is generated in `.preview/`; restart it after changing source files.
The build checks every locale. `npm run build -- --locale fr` checks one locale.

## Content interface

- `docs/` and `api-src/`: authored pages and API reference definitions.
- `i18n/`: translations and the authored English `code.json` message catalog. `npm run i18n-status` reports stale translations.
- `src/data/`: diagrams, sensors, gallery entries, homepage metadata and navigation sections.
- `src/components/visual/`: simulator-specific interactive examples. Register new exports in `src/components/index.ts`.
- `src/content/Translate.tsx`: supplies English fallback messages from the public catalog.
- `static/media/`: images, videos and posters.
- `scripts/apigen/` and `src/remark/`: API generation and content transforms.

Interactive examples import `@site/src/runtime/Frame`, `@site/src/runtime/Button`, and the shared figure styles under `@site/src/runtime/styles/`.
Both renderers supply this interface. A new example using those controls and SVG primitives needs no production-theme change.
A new shared control or presentation style requires a runtime interface change in both renderers.

`doc-site.json` declares the content format and exact engine release. `genesis-world.ref` pins its source commit.
Generated API pages and engine facts are build outputs; the production builder regenerates them from that commit.
All page and message translations stay with their release. Stale translations fall back to English in the assembled production build.

## Releases

`release/1.5.0` maintains documentation for Genesis World 1.5.0. `v1.5.0` marks its initial publication.
Documentation corrections advance the release branch and replace `/1.5.0/`, without moving the tag or creating documentation revision tags.
`releases.json` lists supported engine releases. Add the version when creating its release branch, and update `doc-site.json` and `genesis-world.ref` together.

The private publisher updates one release at a time and retains previous built artifacts for rollback.
The version menu reads the published release list, so adding a release does not require rebuilding older releases.
The site root redirects to the highest published version. There are no `stable`, `latest`, or `next` publication aliases.

Public pull requests run content checks and build the neutral preview without private credentials.
Production builds use approved public revisions. Local builds and publishing do not require a private GitHub repository or a pull request.
