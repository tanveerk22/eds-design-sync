# Design-sync showcase: implementation roadmap

## Outcome and boundaries

Demonstrate routine theming changes moving from UX to QA to an architect without a developer
hand-editing CSS on every change. It reduces implementation handoffs; it cannot eliminate visual,
accessibility or content bugs. Structural/layout/interaction changes remain engineering work.

| Milestone | Outcome | State |
| --- | --- | --- |
| 1 — Local foundation | EDS boilerplate, token contract, compiler, specimen and guide | Implemented locally |
| 2 — Connected skeleton | Hosted repo, Tokens Studio roundtrip, DA index/nav/footer, EDS previews, token PR automation | Account inputs and workflow permission needed |
| 3 — Figma scope freeze | Generic foundations/components and approved reference-homepage templates | Planned |
| 4 — Homepage migration | Token-driven EDS blocks and DA-authored index | Planned |
| 5 — Release governance | Visual/accessibility gates, QA approvals, rollback rehearsal | Planned |

## Milestone 2: connect the skeleton

### GitHub and automation

Confirm owner/repo, visibility, UX/QA/architect identities, and applicable GitHub plan features.
Publish only to that confirmed destination; main is the initial delivery branch.

Workflow changes were blocked during local setup. The template's existing workflows were **not**
modified, and they currently lint only—not the intended design-token quality gate.
Before publishing, approve reviewing/removing the template cleanup/sync jobs and adding:

1. **Quality workflow:** pull requests to main and main pushes run `npm ci` and `npm run check`
   using Node 24.15+. Use read-only repository permissions for untrusted PR validation.
2. **Design workflow:** same-repository `design-*` pushes only. Refuse changes outside
   `tokens/tokens.json` and generated `styles/tokens.css`; run approved tooling from current main,
   not arbitrary branch scripts. Reject stale tooling or require a rebase before token automation.
3. Generate CSS; commit only `styles/tokens.css` to the **same branch**; never force-push or merge.
4. Validate the final commit, then create/reuse a PR to main. Serialize per branch and reject a
   remote head that advanced during validation. No-op runs must not create duplicate commits/PRs.
5. Add both `/theme-preview.html` and `/` branch URLs to the PR, labelled as unverified until
   provisioning and initial content preview have succeeded.
6. Give this trusted automation only required Contents/PR/Checks write permissions.
   Enable GitHub's setting permitting Actions to create PRs if allowed by organization policy.
7. Account for `GITHUB_TOKEN` event suppression: bot-generated commits and PR creation may not
   trigger normal PR workflows. Validate the final head in the generating workflow and publish a
   check on that exact SHA, or use an approved GitHub App that triggers the independent checks.
   Do not assume a green check on the designer's earlier commit validates the generated commit.

Protect main: forbid direct designer pushes, require the architect and QA review model, require
quality checks, and dismiss stale approvals on new commits where supported. Confirm available
ruleset features rather than claiming they are configured. CODEOWNERS cannot enforce two distinct
roles by itself, and reviewer identities are not known yet. Figma sync credentials have repository
write scope, not path-only authority; the automation's path gate is a convenience boundary,
not a substitute for repository access policy.

### Experience Workspace (DA)

1. The repository owner installs [aem-code-sync](https://github.com/apps/aem-code-sync/installations/new)
   for only the new repo and chooses DA/Experience Workspace in the setup wizard.
2. Verify `https://admin.hlx.page/ping/OWNER/REPO` returns 200. This is not content verification.
3. With the appropriate Adobe access, confirm site config has
   `content.source = {"type":"markup","url":"https://content.da.live/OWNER/REPO"}`.
   Do not rely on deprecated `fstab.yaml`.
4. Author original index/nav/footer content in DA and preview each. Homepage needs a real H1.
5. Verify the main homepage and a design branch's homepage/specimen over HTTP and in a browser.
   Branches share site content by default; they are code previews, not isolated content environments.

`https://BRANCH--REPO--OWNER.aem.page/` is the QA pattern. Keep branch/repo/owner compatible with
EDS hostname rules and total label length. Code merge into main delivers code; publish DA content
separately. Do not equate an Actions job completing with content deployment.

### Figma / Tokens Studio

Follow [the setup guide](tokens-studio-setup.md). A Figma file with edit access and a user-side plugin
session are required. Prove a real token push/pull roundtrip and retain evidence of the resulting PR,
validated commit, reachable preview and QA/architect approval before declaring this milestone complete.

## Milestone 3: freeze the Figma scope

Reference: <https://www.audemarspiguet.com/en/home>. The page changes; do not treat its live state
as an immutable requirement. Capture approved desktop/tablet/mobile baselines and date the capture
inside the actual design file when made.

Inventory observed from the current page: navigation, craft/heritage hero, collection spotlight,
AP Houses, museum, archives, boutique discovery, newsletter and footer. Confirm the full browser
experience, interactions, overlays, video behavior and regional differences before signoff.

Create these Figma pages:

- Foundations: primitive palette, font families, spacing, semantic roles and contrast pairings.
- Components: navigation, buttons, editorial features, media cards and footer.
- Homepage templates: agreed desktop/tablet/mobile compositions with explicit responsive behavior.
- Scope baseline: approved reference captures, interaction notes, inclusion/exclusion decisions.

Use generic reusable tokens and components rather than hardcoding one brand everywhere.
Apply managed tokens to the Figma design; don't assume arbitrary layer changes can be exported.
Use approved licensed media/fonts or original placeholders; none were copied into this skeleton.

## Milestones 4–5: migrate, validate, deliver

Start with DA-authored content and content models, then reusable EDS blocks using the migration
and content-driven-development workflow. Do not turn the homepage into a static screenshot.
Implement approved responsive behavior, accessibility, reduced-motion treatment and performance.

Introduce visual comparisons at agreed viewports and representative content, accessibility/contrast
checks, and baseline review. QA records approval of the exact PR head; an architect approves
release. Intentionally updated snapshots are reviewed, not auto-accepted.

Start with main. Add dev only when there is a concrete environment/content-isolation need.
Revert an approved token commit and regenerate CSS to roll back theming; content rollback is
separate. Rehearse this before describing the flow as production-ready.

## Account-dependent prerequisites

Confirmed GitHub destination/visibility; permission for workflow changes; reviewer identities;
AEM Code Sync installation; Adobe DA access; a Figma file with edit access; Tokens Studio installed
and configured by the account owner. None of those external integrations has been completed here.

The local environment currently has Node 22.14, older than the inherited lint tooling's supported
runtime. Local checks completed on that runtime, but installation of Node 24 was permission-blocked.
Use the version in `.nvmrc` and rerun `npm run check` before enabling hosted automation.
