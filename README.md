# Duane's Smoke Lab
A personalized iPhone-first cold- and hot-smoking recipe and experimentation companion, created as a Christmas gift. Experiment. Smoke. Share.
Development specifications: [AGENTS.md](AGENTS.md), [REQUIREMENTS.md](REQUIREMENTS.md), [ROADMAP.md](ROADMAP.md), [design](docs/DESIGN.md), [food safety](docs/FOOD_SAFETY.md).
Status: core app and bundled recipe/guidance library are integrated. Content is source-linked; some cold-smoking entries are clearly identified as adaptations or flavor experiments, not validated food processes. The app remains undeployed. Proposed hosting: GitHub Pages or equivalent static HTTPS host, subject to owner approval of visibility.

## Run locally

Run `python3 -m http.server 8000` from the repository root and open
`http://localhost:8000/`. A secure hosting origin or localhost is needed for
offline installation. Run the focused data tests with `node --test tests/*.test.mjs`
(Node 22 or later).

The app includes a recipe library, personal recipes, an experiment journal, a
wood guide, a timer, print layouts, and local backup and restore. Settings
contains a switch for non-food test fixtures. Photos can be attached as JPEG, PNG, WebP, GIF, or HEIC/HEIF when the browser can decode them. New photos are compressed on-device. Data is stored in IndexedDB and is specific to the browser
and origin. Backups include photo data and can be moved between origins.

## Content and updates

See the [branding and content handoff](docs/CONTENT_HANDOFF.md) for exact asset paths, image sizes, and JSON examples.

When updating bundled files, update the cache version and asset list in
`sw.js`. A new worker takes over after clients of the previous version close.
Keep the IndexedDB version and backup schema stable unless a change requires
an explicit migration. Version 1 initializes a fresh database and rejects
unsupported backup versions. The optional smoking method is compatible with existing version 1 records and backups.

## Release checks

On a physical iPhone, install with Safari, open the app online, then reopen
offline. Make and restore a backup in the installed app using Files, including
a photo. In the recipe editor, take a photo and pick a HEIC image from the library, then set the primary photo and reorder the set. Repeat an update with saved records in place. Print a long personal
recipe and a collection in Safari, and check Letter and 4×6 AirPrint output
and the system PDF workflow. If the printer does not offer 4×6, use Letter.
Check continuation headers in Safari Print/PDF and AirPrint. When bundled
recipe photography arrives, verify representative Full Color Letter and 4 × 6
prints and confirm the photos load offline. On a physical iPhone, let a timer
expire while the screen is locked, then unlock and confirm the elapsed state
and countdown are correct. Check the Clock-app alternative for audible alarms.

Bundled content and branding are integrated. Final source review, recipe verification, physical iPhone checks, and owner approval of hosting and likeness use are required before release.
