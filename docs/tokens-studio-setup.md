# Tokens Studio setup and token contract

## What this integration means

Git stores the approved design-token source. Tokens Studio lets UX pull that source into Figma,
apply it to designs, edit tokens, and explicitly push them back to a Git branch. Arbitrary manual
Figma variable/layer edits do **not** automatically become token changes or PRs.

The plugin is installed **inside Figma**, not via npm or Copilot. No Figma access or plugin
installation is claimed by this repository.

## First connection (UX + architect)

1. Create a Figma design file you own and install/open Tokens Studio from Figma's plugin browser.
2. Once a GitHub destination is confirmed and the skeleton is published, create a short-lived,
   fine-grained GitHub credential restricted to that repository with Contents read/write.
   Enter it only in the plugin's GitHub provider configuration, never a repository file or chat.
   GitHub permissions do not restrict writes to a folder, so protect main and review access.
3. Configure GitHub sync: repository `OWNER/REPOSITORY`, initial branch `design-theme-demo`,
   **single file** path `tokens/tokens.json`. Save and **Pull first**, rather than replacing
   the seeded repository data with an empty Figma file.
4. Check the `primitive` and `semantic` sets are available; enable semantic and make primitive
   available as the source for references. Both sets must participate in alias resolution.
5. Apply tokens to a small Figma specimen: surface, text, accent button, body/heading typography
   and spacing. Use the actual installed font family names; the seed uses Arial and Georgia.
6. Create a short, lowercase branch such as `design-accent-test` from `design-theme-demo` (avoid
   `/`, double hyphens, and long names for predictable EDS hostnames) and select it. Without Pro,
   create it on GitHub and set the **Branch** field in the sync provider settings. Never push
   edits straight to `design-theme-demo`. Pull before editing an existing branch.
7. Change `color.accent` in the semantic set, then push with a useful change description.
   Confirm that the GitHub diff updates only `tokens/tokens.json` initially.
8. For branches named `design-*`, the **Design tokens** GitHub Action validates the tokens,
   commits the generated CSS to that branch and opens a PR with the EDS preview link. See the run
   and its CSS changes in the repository's **Actions** tab. Pull in Tokens Studio before the next
   edit, because the Action adds a commit to your branch.
   An older design branch must be updated from `design-theme-demo` to pick up Action changes.
9. After merge, pull `design-theme-demo` into Tokens Studio. Use a fresh design branch per change,
   or rebase an existing one before reuse so it does not drift from approved tooling.

Multi-file sync and advanced theme features may require Tokens Studio Pro. This milestone uses
single-file storage and makes no assumption that a paid license exists. Verify actual plugin
version and export settings when connecting; the compiler deliberately rejects unsupported formats.

## Supported contract

Theme and component files live beside `tokens.json` (see the
[folder mapping](../README.md#token-folder-mapping)). Single-file sync manages only `tokens.json`,
so edit those other files in GitHub. Tokens Studio folder sync (a Pro feature, storage path
`tokens`) can write them from sets named like `theme/dark`; the base sets then become
`primitive.json` and `semantic.json`, which the converter also accepts.

The base file (`tokens/tokens.json`) follows these rules; theme and component files use the same
value formats and types:

- Single JSON file with exactly `primitive` and `semantic` token sets and
  `$metadata.tokenSetOrder: ["primitive", "semantic"]`.
- Legacy Tokens Studio `type` / `value` scalar format, **not** DTCG `$type` / `$value`.
- `$themes: []`: one active theme initially. No theme switching or per-set overrides.
- Lowercase dotted paths generated from lowercase alphanumeric/hyphen group names.
- Token names must be unique across sets. Sets are organizational containers, not alias namespaces:
  `{palette.green}` is valid; `{primitive.palette.green}` is not.
- `color`: hex RGB/RGBA, with 3, 4, 6 or 8 hex digits.
- `fontFamilies`: simple family names or comma-separated CSS families; use a single installed
  family in Figma. CSS fallbacks are appended in the EDS variable mapping.
- `fontSizes`, `sizing`: positive numeric strings with `px`, `rem`, or `em`.
- `spacing`, `borderRadius`: nonnegative numeric strings with those same units.
- Whole-value aliases such as `{palette.green}` with matching types. Interpolated expressions,
  composite typography/shadows, math, gradients, named themes, and set overrides are not supported.

The compiler rejects missing required site bindings, unsupported formats/types, alias cycles,
missing aliases, duplicate paths, ambiguous flattened CSS names, and values outside the supported
syntax. Syntax validation does **not** guarantee good contrast, sensible dimensions, or visual quality.
That is why QA remains a gate.

CSS names include their set for clarity: semantic `color.accent` becomes
`--ds-semantic-color-accent`. All aliases are resolved during generation; the browser receives
ordinary custom properties under `:root, :host`. `npm run tokens:check` rejects stale generated CSS.

Expand this contract only alongside tests and a real plugin roundtrip. If composite typography,
shadows, multiple themes or DTCG are needed, adopt maintained Style Dictionary / sd-transforms
instead of turning the small compiler into a general token engine.
