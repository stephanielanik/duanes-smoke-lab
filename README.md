# Duane's Smoke Lab
A personalized iPhone-first cold-smoking recipe and experimentation companion, created as a Christmas gift. Experiment. Smoke. Share.
Development specifications: [AGENTS.md](AGENTS.md), [REQUIREMENTS.md](REQUIREMENTS.md), [ROADMAP.md](ROADMAP.md), [design](docs/DESIGN.md), [food safety](docs/FOOD_SAFETY.md).
Status: core app in development. Reviewed recipes and branding pending. Proposed hosting: GitHub Pages or equivalent static HTTPS host, subject to owner approval of visibility.

## Run locally

Run `python3 -m http.server 8000` from the repository root and open
`http://localhost:8000/`. A secure hosting origin or localhost is needed for
offline installation. Run the focused data tests with `node --test tests/*.test.mjs`
(Node 22 or later).

The app includes a recipe library, personal recipes, an experiment journal, a
wood guide, a timer, print layouts, and local backup and restore. Settings
contains a switch for non-food test fixtures. Photos can be attached as JPEG,
PNG, WebP, or GIF. Data is stored in IndexedDB and is specific to the browser
and origin. Backups include photo data and can be moved between origins.

## Content and updates

Keep recipe content in `content/recipes.json`. The version 1 catalog uses
`recipes` with stable IDs, a `title`, `reviewStatus: "reviewed"`, and `sources`
with `url` and optional `label`. Recipe display fields are `category`, `wood`,
`description`, `equipment`, `ingredients`, `steps`, `parameters`, `storage`,
`notes`, and `reviewedAt`, as applicable. Use newline-separated text for
multiline fields. Keep equipment and safety entries in `content/guides.json`
with `title`, `body`, review status and sources. Wood pairings use `food`,
`wood`, and optional `note` for flavor descriptions.

When updating bundled files, update the cache version and asset list in
`sw.js`. A new worker takes over after clients of the previous version close.
Keep the IndexedDB version and backup schema stable unless a change requires
an explicit migration. Version 1 initializes a fresh database and rejects
unsupported backup versions.

## Release checks

On a physical iPhone, install with Safari, open the app online, then reopen
offline. Make and restore a backup in the installed app using Files, including
a photo. Repeat an update with saved records in place. Print a long personal
recipe and a collection in Safari, and check Letter and 4×6 AirPrint output
and the system PDF workflow. If the printer does not offer 4×6, use Letter.
Confirm that the timer still shows the right time after locking the phone.

Approved branding and reviewed content are pending. Hosting and likeness
approval are required before release.
