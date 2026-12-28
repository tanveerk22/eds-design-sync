# EDS Design Sync

A design-to-code showcase built on [Adobe's EDS boilerplate](https://github.com/adobe/aem-boilerplate).
The first milestone is an **original, token-driven theme specimen**, not a migrated brand homepage.

```text
Figma + Tokens Studio
  -> token JSON on a design branch
  -> validate + generate committed CSS + open PR       [planned automation]
  -> QA reviews the EDS branch preview                 [requires site activation]
  -> architect approves -> merge main -> code delivery
```

**Repository:** https://github.com/tanveerk22/eds-design-sync (public).

**Available:** boilerplate, Tokens Studio–compatible single-file tokens, validated
CSS generation, a theme specimen, and a teammate walkthrough.
**Not connected yet:** Figma/Tokens Studio, Experience Workspace/DA,
Code Sync, and the automatic PR pipeline. Repository workflow changes were permission-blocked;
the original boilerplate workflows remain untouched and are not the planned design pipeline.

## Show it to a teammate

Use Node **24.15+ within the 24.x line** (`nvm use` reads `.nvmrc`).

```sh
npm ci
npm run tokens:build
npm run check
npm run preview
```

Open <http://127.0.0.1:4173/theme-preview.html>. This local-only server serves the specimen
and its styles; it does not pretend to connect to DA.

1. Show `tokens/tokens.json`: `primitive` provides raw values; `semantic` names their purpose.
2. Change `semantic.color.accent.value` from `{palette.green}` to `#284b63`.
3. Run `npm run tokens:build` and refresh. The accent swatch, links and accent button now change together.
4. Inspect the JSON/CSS diff. This is the change a future design-branch PR will carry.
5. Restore the original token value and regenerate CSS.

This command-line edit demonstrates the repository side only. A real Figma roundtrip must still
be verified in your Figma account. Designers will use Tokens Studio instead of editing JSON.

## Project map

| Path | Purpose |
| --- | --- |
| `tokens/tokens.json` | Tokens Studio single-file storage, authored source |
| `tools/build-tokens.mjs` | Bounded compiler and validation |
| `styles/tokens.css` | Generated artifact; never edit manually |
| `styles/styles.css` | Existing EDS variables mapped to semantic tokens |
| `head.html` | Loads generated tokens before the EDS styles |
| `theme-preview.html` | Original standalone theme specimen |
| `docs/tokens-studio-setup.md` | UX/plugin setup and token contract |
| `docs/project-plan.md` | Roadmap, approval model and activation prerequisites |

EDS still serves plain JS/CSS without a runtime build step. The token-generation command is
development/CI tooling: generated CSS is committed before Code Sync delivers it.
No new runtime dependencies or proprietary fonts/assets are included.

## GitHub and site activation

The checkout originated from Adobe's repository. Its origin and package metadata now point to
`tanveerk22/eds-design-sync`. **Do not push to Adobe's upstream.**

Do not treat the inherited template workflows as ready for this project: review the template
cleanup workflow before the first hosted push, and replace/approve CI explicitly.
See [the activation plan](docs/project-plan.md) before publishing.

Install [AEM Code Sync](https://github.com/apps/aem-code-sync/installations/new) for only
`tanveerk22/eds-design-sync`, then choose Experience Workspace / DA in the setup wizard.

The target main preview is `https://main--eds-design-sync--tanveerk22.aem.page/`.
The standalone specimen target is
`https://main--eds-design-sync--tanveerk22.aem.page/theme-preview.html`.
For Tokens Studio, configure repository `tanveerk22/eds-design-sync`, branch `main`,
file `tokens/tokens.json`, and **Pull first**. Use `design-theme-demo` for changes.
No live site is claimed. Merging code into main and publishing DA content are separate operations.

## Sources

- [Tokens Studio GitHub sync](https://docs.tokens.studio/token-storage/remote/sync-git-github)
- [EDS project anatomy](https://www.aem.live/developer/anatomy-of-a-project)
- [AEM Code Sync installation](https://github.com/apps/aem-code-sync/installations/new)
- [Reference homepage for a later scope freeze](https://www.audemarspiguet.com/en/home)

The boilerplate's Apache license and existing notices are preserved.
