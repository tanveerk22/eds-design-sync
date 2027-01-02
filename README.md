# EDS Design Sync

A design-to-code showcase built on [Adobe's EDS boilerplate](https://github.com/adobe/aem-boilerplate).
The first milestone is an **original, token-driven theme specimen**, not a migrated brand homepage.

```text
Figma + Tokens Studio
  -> token JSON on a design branch
  -> validate + generate committed CSS + open PR       [GitHub Action]
  -> QA reviews the EDS branch preview                 [requires site activation]
  -> architect approves -> merge design-theme-demo
```

**Repository:** https://github.com/tanveerk22/eds-design-sync (public).

**Available:** boilerplate, Tokens Studio–compatible single-file tokens, validated
CSS generation, a theme specimen, and a teammate walkthrough.
**Token automation:** a push to a `design-*` branch runs the
[Design tokens workflow](.github/workflows/design-tokens.yaml). It accepts token changes only,
validates them with tooling from `design-theme-demo`, commits the generated CSS to the same
branch and opens or updates a PR into `design-theme-demo` with preview links. It never merges.
`design-theme-demo` is the default base branch. To use another, set the repository variable
`DESIGN_BASE_BRANCH` under **Settings → Secrets and variables → Actions → Variables**. The new
branch must already contain the converter and this workflow. Opening the PR requires the
repository setting
**Settings → Actions → General → Allow GitHub Actions to create and approve pull requests**.
**Not connected yet:** Experience Workspace / DA content.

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
| `tokens/**/*.json` | Authored token source; see the folder mapping below |
| `tools/build-tokens.mjs` | Bounded compiler and validation |
| `styles/tokens.css`, `styles/theme/`, `styles/components/` | Generated artifacts; never edit manually |
| `styles/styles.css` | Existing EDS variables mapped to semantic tokens |
| `head.html` | Loads generated tokens before the EDS styles |
| `theme-preview.html` | Original standalone theme specimen |
| `docs/tokens-studio-setup.md` | UX/plugin setup and token contract |
| `docs/project-plan.md` | Roadmap, approval model and activation prerequisites |

EDS still serves plain JS/CSS without a runtime build step. The token-generation command is
development/CI tooling: generated CSS is committed before Code Sync delivers it.
No new runtime dependencies or proprietary fonts/assets are included.

## Token folder mapping

`npm run tokens:build` converts every JSON file under `tokens/` to CSS at the same path under
`styles/`. It removes generated CSS whose source was deleted and never overwrites hand-written CSS.

| Source | Output | Applies to |
| --- | --- | --- |
| `tokens/tokens.json` | `styles/tokens.css` | `:root` (base values) |
| `tokens/theme/dark.json` | `styles/theme/dark.css` | `body.dark`: pages with `theme: dark` metadata |
| `tokens/components/cards/cards.json` | `styles/components/cards/cards.css` | `.cards`, as `--ds-cards-*` |

- Theme files may only override existing `semantic` tokens. `scripts/scripts.js` loads the theme.
- Other files are scoped to the class matching their file name. A new component stylesheet must be
  imported once by its block CSS, as [cards.css](blocks/cards/cards.css) does.
- Aliases such as `{color.accent}` stay as `var()` references, so themes also reach components.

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
For Tokens Studio, configure repository `tanveerk22/eds-design-sync`, file `tokens/tokens.json`,
and **Pull first**. For each change, set the branch to a new `design-*` branch created from
`design-theme-demo`.
No live site is claimed. Merging code into main and publishing DA content are separate operations.

## Sources

- [Tokens Studio GitHub sync](https://docs.tokens.studio/token-storage/remote/sync-git-github)
- [EDS project anatomy](https://www.aem.live/developer/anatomy-of-a-project)
- [AEM Code Sync installation](https://github.com/apps/aem-code-sync/installations/new)
- [Reference homepage for a later scope freeze](https://www.audemarspiguet.com/en/home)

The boilerplate's Apache license and existing notices are preserved.
