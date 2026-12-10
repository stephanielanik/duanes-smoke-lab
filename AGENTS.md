# Development instructions
Build an iPhone-first, accessible, static progressive web app for a Christmas gift. Prefer plain HTML, CSS and modular JavaScript; no backend, accounts, tracking or paid dependencies. Read REQUIREMENTS.md, ROADMAP.md and docs/DESIGN.md. Use Battle Buddy (stephanielanik/pokemon-battle-buddy) as a read-only reference, never modify it.
- Preserve user data across updates; version schemas and test migrations, export/import validation and recovery. Never silently overwrite data. Use IndexedDB for photos and structured records; avoid storing large images in localStorage.
- Food safety is a release gate. Never invent temperatures, times, shelf life, preservation claims or instructions. Only publish reviewed content with source URLs; distinguish personal recipes from reviewed recipes. See docs/FOOD_SAFETY.md.
- Keep content separate from UI. Render user input safely as text; validate imported data. No external transmission of personal recipes or photos.
- Use relative paths compatible with GitHub Pages project URLs; cache versioned assets and provide offline fallback. Test update behavior without data loss.
- Test core flows and responsive layouts; document real iPhone/AirPrint checks still needed. Keep tests focused, not excessive.
- Work independently on clear requirements; report blockers and decisions. Do not make repo public or deploy personal artwork without owner approval. Commit coherent changes. Prioritize Christmas release over expansion.

## Shared maintenance for Duane and Don

Duane’s Smoke Lab (`stephanielanik/duanes-smoke-lab`) is the primary development repository. Don’s Smoke Lab (`stephanielanik/dons-smoke-lab`) is a separate app with its own releases.

1. For general app improvements, bug fixes, shared recipes, general guides, food safety corrections, and reusable illustrations, implement and test the change in Duane’s repository first. Then adapt the equivalent change selectively in Don’s repository. Use the Duane commit as a reference and review the diff in each repository.
2. Preserve each app’s branding, colors, icons, storage identifiers, service worker cache names and scope, manifest, backup format and compatibility, and recipient-specific content. If an update needs a cache version bump, use that app’s own version. Avoid wholesale merges or whole-file replacements of recipe and guide catalogs. Copy or edit only the shared entries and assets that apply.
3. For a recipient-specific change, edit only that recipient’s repository. Leave the other app’s release alone.
4. Run `node --test tests/*.test.mjs` independently in each affected repository. For shared changes, run both suites even when the changes look identical. Commit and push separately, then verify that both live deployments serve the intended revisions. Report both commit IDs, test results, and deployment status. For a one-app change, report the affected commit and deployment.
5. Keep both apps independently usable and deployable. Use the existing static setup in each repository. Introduce a shared framework, third repository, build system, or other infrastructure only when there is a demonstrated need.
