# Branding and content handoff

Paths below are relative to the repository root. This contract describes what the current app reads. The examples use paper swatches and reserved `example.invalid` URLs. They are schema illustrations only and belong in this document. Keep the bundled lists empty until the corresponding material is approved.

## Branding

The approved artwork is integrated. See the [branding asset inventory](../assets/README.md)
for exact PNG paths, pixel dimensions, placements, colors and typography. The artwork
includes the portrait and cattle brand. The layout uses the full-color master on
the home screen and in the header, and the dedicated circular logo on printed recipes
and collections. Keep these assets at their existing paths when updating the artwork.

## Smoking methods

Recipe entries use the string field `method` with `"cold"` for Cold Smoking or `"hot"` for Hot Smoking. Specify the method for newly reviewed content. Omit the field or use `""` when the method is unknown. The library accepts older entries that omit it; other values are invalid. Legacy personal recipes and experiment records with no method appear as **Not specified** in the app.

Personal recipes and experiments use the same field and values in version 1 backups. Example field fragments are `{"method":"cold"}` and `{"method":"hot"}`; an unknown method exports as `{"method":""}`. Changing a method does not change any recipe instructions or experiment measurements.

Food-specific safety guidance belongs in the reviewed `safety` list. Keep source-backed recipe requirements in recipe fields such as `parameters` and `storage`, scoped to the specific food and method. Keep `woodPairings[].note` for flavor. Wood pairings carry no temperature or safety requirements.

## Recipes

Save a JSON object in `content/recipes.json` with `schemaVersion` set to the number `1` and a `recipes` array. Each visible entry needs a unique, stable `id` of 1–120 ASCII letters, digits, underscores or hyphens. Favorites use this ID, so keep it stable when revising a recipe. Each entry also needs a nonblank `title`, `reviewStatus` equal to `"reviewed"`, and a nonempty `sources` array. An optional catalog-level `reviewStatus` may describe the catalog for maintainers. The app uses individual recipe status to determine visibility.

All display fields below are strings. Omit optional fields when they do not apply. Use JSON `\n` escapes for newlines in ingredient lists and steps. Use consistent spelling and casing for `category` and `wood`, which are exact-match filters. Put the reviewed date in `reviewedAt` as `YYYY-MM-DD`. Each source is an object with an absolute HTTP or HTTPS `url` and an optional human-readable `label`. For each applicable parameter and storage statement, use wording supported by the cited review.

```json
{
  "schemaVersion": 1,
  "recipes": [
    {
      "id": "example-paper-swatches",
      "title": "Paper swatches",
      "method": "hot",
      "category": "Layout example",
      "wood": "Sample A",
      "description": "Non-food example for the handoff.",
      "equipment": "Sample folder",
      "ingredients": "2 paper swatches\n1 sample folder",
      "steps": "Arrange swatches by color.\nRecord the preferred layout.",
      "notes": "Schema illustration only.",
      "reviewStatus": "reviewed",
      "reviewedAt": "2026-12-08",
      "sources": [
        { "url": "https://example.invalid/recipe-source", "label": "Example source" }
      ]
    }
  ]
}
```

The optional `parameters` and `storage` keys are omitted in this example because it contains no food directions.

Use one ingredient per line for the cooking checklist. A standalone line
ending in a colon appears as a group label. Number instruction lines with
`1.`, `2.`, and so on. To add a bold action heading in the on-screen
instructions, start the step text with a short label such as `Preheat:` or `**Action heading:**`. For example,
`1. **Sort the swatches:** Arrange them by color.` Use the optional
`flavorVariations` string for a separate expandable section. Keep essential
limits and handling in `criticalSafety` and in the applicable instructions.
Safety and storage fields render in the collapsed **Safety & Storage** section
below Ingredients and Instructions.

## Bundled recipe images

Place generated artwork in `assets/recipes/<recipe-id>/`. Use lowercase letters,
digits and hyphens for the folder name and each filename. Use local WebP only
and avoid third-party recipe photography. Use the same primary file for the
library thumbnail and detail view. A 4:3 composition at about 1200 × 900 px
works for both. Use about 1200 × 900 px for serving ideas as well, with room
around the subject for thumbnail cropping. Aim for 100–250 KB per image so the
library can download for offline use. Strip unnecessary metadata on export.

Add either field independently to the recipe object. `primaryImage` is one
object. `servingImages` is an array in display order. Each image has a
repository-relative `src` and required descriptive `alt` text. Set optional
`variation` on a serving image to match a subsection heading or a bullet’s
label before the colon. Matched images appear beside that variation in the
app and in photo-enabled Full Color prints. Describe the
visible subject. The image disclosure appears once under **Settings → About**.
Recipe photography has no visible captions in the app or in print. The paths
below are examples.

```json
{
  "primaryImage": {
    "src": "assets/recipes/example-paper-swatches/primary.webp",
    "alt": "Cream and amber paper swatches arranged in a fan"
  },
  "servingImages": [
    {
      "src": "assets/recipes/example-paper-swatches/layout-grid.webp",
      "alt": "Four paper swatches arranged in a two-by-two grid"
    }
  ]
}
```

The service worker reads the catalog and precaches its reviewed local image
references. Commit the WebPs, catalog edits, and cache version bump together.
A missing referenced file prevents the new offline cache from installing.
Verify the images with networking off after the app finishes its first online
load. Printing includes photos only in **Full Color** with **Food photographs** checked. Bundled images stay in the app bundle.
The shared fallback is `assets/recipe-placeholder.webp` (1200 × 900 px). It
appears for both personal and bundled recipes without a primary photo,
including Full Color print with photographs enabled. It retains the full
artwork and already contains the brand seal. A primary photo replaces it
automatically. Personal photo storage and backup formats are unchanged.

## Recipe printing

Individual recipes and collections share the same print setup. Choose **US
Letter** or **4 × 6 recipe card** and **Full Color**, **Ink Saver**, or **Text
Only**. Letter uses a two-column layout in Full Color and Ink Saver. Cards
use one column. The app saves the settings used for printing. **Select All**
enables sections available for the current selection and style, and **Recipe
Only** clears every optional section. **Reset Defaults** restores Letter and
Ink Saver, with safety and storage enabled, and photos, notes, writing space,
tips, and sources unchecked. Check page breaks in the system print preview.

Only title, ingredients, and instructions are required recipe content in
print. Put essential handling, temperatures, and timing within `steps` so
they are present in every printout. Existing safety text is preserved in the
digital recipe and appears in print when **Safety & storage guidance** is
enabled. Optional section controls appear only when relevant to the recipes
and style selected. Blank writing space is always available.

| Field | Printing behavior |
| --- | --- |
| `servings`, `prepTime`, `smokeTime`, `smokeTemperature` | Compact summary. Use author-supplied display strings. The app leaves absent facts blank. |
| `equipment` | Optional equipment list. Essential equipment use belongs in `steps`. |
| `pelletRecommendations` | Optional array with `wood`, optional `intensity` from 1–5, and optional boolean `preferred`. Legacy `wood` is a fallback. These are flavor ratings. |
| `criticalSafety`, `parameters`, `storage`, `supplementalSafety`, `supplementalStorage` | Optional safety and storage guidance. |
| `servingIdeas`, `flavorVariations`, `servingImages` | Optional ideas, variations, and illustrative serving photos. Photos require Full Color with photographs enabled. |
| `notes` | Editorial tips shown in the recipe’s **Tips** section and available through the separate **Tips** print option. |
| `requiredSources` | References essential to following the instructions, using the same `url` and `label` objects as sources. They appear with instructions in the app and print, including Recipe Only. |
| `sources` | Optional reference links. Review dates stay in the digital recipe. |

Illustrative non-food schema fragment:

```json
{
  "servings": "4 sample layouts",
  "prepTime": "5 minutes of layout setup",
  "pelletRecommendations": [{ "wood": "Sample A", "intensity": 2, "preferred": true }, { "wood": "Sample B", "preferred": true }],
  "criticalSafety": "Non-food fixture marker for the optional safety section.",
  "supplementalSafety": "Optional fixture marker.",
  "supplementalStorage": "Optional fixture storage marker.",
  "servingIdeas": "Try a two-by-two arrangement.",
  "notes": "Use the cream paper for the next sample."
}
```

Personal recipes store photos in order. Optional zero-based `primaryPhoto`
points to the selected photo, with the first photo as the fallback for older
records. Photos and preferences remain in version 1 backups. New imports are
decoded on-device and compressed to JPEG at a maximum 1600-pixel long edge and
700,000 data-URL characters. HEIC/HEIF conversion requires native browser
decoding. If decoding fails, select or export a JPEG. Existing stored photos
are kept in their original formats.

## Serving ideas, variations and tips formatting

Use the same plain-text syntax for bundled recipes and personal recipes.
In `servingIdeas`, `flavorVariations`, or `notes`, start a subsection
with `### Heading`. Start a bullet with `- ` and indent its sub-bullets
two spaces per level. Keep a parent and its children together without a
blank line. Start a new group with a blank line or heading. Use `**bold**`
for labels inside a bullet or paragraph. Existing plain paragraphs, flat
lists, and short variation labels such as `Sweet Heat:` still work.

```text
### Whole Vegetables
- Keep a separate batch for each vegetable.
- Organize the serving options:
  - Whole pieces
  - Crumbled topping

### Make Your Own Smoked Seasonings
- **Sample blend**
  - First ingredient
  - Second ingredient
```

In JSON, encode line breaks as `\n` and keep the two spaces before nested
bullets. The **Serving ideas & variations** and **Tips** print options
preserve this structure. **Personal notes** continues to print only the
reader’s own recipe notes.

## My Recipe Notes

Personal notes are entered on each recipe’s detail screen and autosaved locally
by stable recipe key. In version 1 backups they live in the optional
`data.recipeNotes` object, such as `{"library:example-paper-swatches":"Try another layout."}`.
Personal recipe copies have their own `personal:<id>` keys. Existing personal
recipe `personalNotes` values migrate into this object on load or restore.
The **Personal notes** print option uses these notes, separate from editorial
`notes` shown as **Tips**.

## Wood pairings, safety guidance and equipment guides

Save all three lists together in `content/guides.json` with the numeric `schemaVersion` set to `1`. Use an empty array for any list still pending.

| Array | Entry fields |
| --- | --- |
| `woodPairings` | Required string `food` and `wood`. Optional string `note` for flavor context. Keep labels consistent so related entries group under the same filters. Entries render as soon as they have string labels, so add only approved pairings and keep notes to flavor. |
| `safety` | Required strings `title` and `body`, `reviewStatus: "reviewed"`, and a nonempty `sources` array. |
| `equipment` | Same fields as safety. Use the reviewed manufacturer guidance for the applicable equipment. |

For safety and equipment, use the same source objects as recipes. Write `body` as plain text with `\n` escapes for line breaks. Retain the supporting claims, dates and limitations in the research record per [food-safety policy](FOOD_SAFETY.md).

```json
{
  "schemaVersion": 1,
  "woodPairings": [
    {
      "food": "Paper swatches",
      "wood": "Sample A",
      "note": "Non-food example showing the filter fields."
    }
  ],
  "safety": [
    {
      "title": "Example safety heading",
      "body": "Placeholder showing the structure of a safety entry.",
      "reviewStatus": "reviewed",
      "sources": [
        { "url": "https://example.invalid/safety-source", "label": "Example safety source" }
      ]
    }
  ],
  "equipment": [
    {
      "title": "Example equipment heading",
      "body": "Placeholder showing the structure of an equipment entry.",
      "reviewStatus": "reviewed",
      "sources": [
        { "url": "https://example.invalid/equipment-manual", "label": "Example equipment manual" }
      ]
    }
  ]
}
```

### Structured guide layouts

Keep the existing plain-text `body` field. It supports blank lines for
paragraphs, `## Heading`, bulleted lines beginning with `- `, numbered lines
beginning with `1. `, and `**bold text**`. Equipment and serving ideas use
the same formatting. Keep URLs and content in their reviewed fields.

For richer layouts, add an optional stable lowercase hyphenated `id`,
`relatedRecipes` containing stable bundled recipe IDs, and an optional
`blocks` array. Blocks render after any text in `body`. Use an empty
`body` when supplying the full guide as blocks. Supported blocks are
`heading` and `paragraph` with `text`, `list` and `steps` with string
`items`, `table` with optional `caption`, string `columns`, and matching
`rows`, and `image` with local `src`, descriptive `alt`, and optional
`caption`. Store WebP illustrations under `assets/guides/<guide-id>/`.
The offline cache discovers images from reviewed guides when the cache
version is bumped.

```json
{
  "id": "layout-example",
  "body": "",
  "relatedRecipes": ["example-paper-swatches"],
  "blocks": [
    { "type": "heading", "text": "Compare layouts" },
    { "type": "list", "items": ["Gather the sample cards.", "Arrange by color."] },
    { "type": "table", "caption": "Sample layouts", "columns": ["Name", "Shape"], "rows": [["A", "Grid"]] },
    { "type": "image", "src": "assets/guides/layout-example/grid.webp", "alt": "Four paper cards in a square grid" }
  ]
}
```

## Integration check

After changing bundled app files, bump the cache version in `sw.js` so existing installs receive the new files. The listed paths are already cached. Run the local server from the [README](../README.md), check recipe filters and source links, both wood filters, both guidance screens, and the icon in the header and print view. Check the Home Screen icon and offline content after an update on iPhone. Hosting and release remain subject to owner approval.
